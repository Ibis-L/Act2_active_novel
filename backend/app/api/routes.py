"""FastAPI REST endpoints and WebSocket gateway with strict player isolation."""

from __future__ import annotations

import asyncio
import json
import uuid
from typing import Any, Dict, List, Optional

from fastapi import (
    APIRouter,
    Depends,
    Header,
    HTTPException,
    Query,
    Request,
    WebSocket,
    WebSocketDisconnect,
)

from app.engine.match_coordinator import MatchCoordinator
from app.metrics import WS_CONNECTIONS
from app.models.schemas import (
    CreateMatchRequest,
    DraftCardsRequest,
    JoinMatchRequest,
    LocationId,
    MatchPhase,
    MatchState,
    MoveLocationRequest,
    NpcId,
    PlayerSession,
    WSIncomingMessage,
)
from app.npcs.profiles import LOCATION_NPCS, NPC_DEFINITIONS
from app.security.auth import verify_access_token

router = APIRouter()


def get_coordinator(request: Request) -> MatchCoordinator:
    return request.app.state.coordinator


def _resolve_player_from_token(
    match: MatchState, token_str: str, secret: str
) -> Optional[PlayerSession]:
    claims = verify_access_token(token_str, secret)
    if claims and claims.get("match_id") == match.match_id:
        pid = claims.get("sub")
        if pid in match.players:
            return match.players[pid]
    return None


async def get_authenticated_player(
    match_id: str,
    x_player_token: Optional[str] = Header(default=None),
    coordinator: MatchCoordinator = Depends(get_coordinator),
) -> tuple[MatchState, PlayerSession]:
    match = await coordinator.store.get_match(match_id)
    if not match:
        raise HTTPException(status_code=404, detail="Match not found")
    if not x_player_token:
        raise HTTPException(status_code=401, detail="Missing X-Player-Token")
    player = _resolve_player_from_token(match, x_player_token, coordinator.settings.jwt_secret)
    if player is not None:
        return match, player
    raise HTTPException(status_code=403, detail="Invalid or expired player token for this match")


def _build_player_safe_snapshot(
    coordinator: MatchCoordinator, match: MatchState, player: PlayerSession
) -> Dict[str, Any]:
    """Build a strictly isolated state snapshot. Never leaks opponent's cards, scores, or chats."""
    opponent_info = None
    for pid, other in match.players.items():
        if pid != player.player_id:
            opponent_info = {
                "display_name": other.display_name,
                "ready": other.ready,
                "is_ai_opponent": other.is_ai_opponent,
                "current_location": other.current_location.value,
                "pos_x": other.pos_x,
                "pos_y": other.pos_y,
            }

    loc = player.current_location
    npcs_here = [
        {
            "id": nid.value,
            "name": NPC_DEFINITIONS[nid].name,
            "title": NPC_DEFINITIONS[nid].title,
            "opening_line": NPC_DEFINITIONS[nid].opening_line,
            "personality": NPC_DEFINITIONS[nid].personality,
        }
        for nid in LOCATION_NPCS.get(loc, [])
    ]
    if match.phase == MatchPhase.ACTIVE and match.rowan_location == loc:
        rowan = NPC_DEFINITIONS[NpcId.ROWAN]
        npcs_here.append(
            {
                "id": rowan.id.value,
                "name": rowan.name,
                "title": rowan.title,
                "opening_line": rowan.opening_line,
                "personality": rowan.personality,
            }
        )

    return {
        "match_id": match.match_id,
        "room_code": match.room_code,
        "phase": match.phase.value,
        "remaining_seconds": coordinator.remaining_seconds(match),
        "end_timestamp": match.end_timestamp,
        "player": {
            "player_id": player.player_id,
            "display_name": player.display_name,
            "slot": player.slot,
            "current_location": player.current_location.value,
            "ready": player.ready,
            "profile": player.profile.model_dump(),
        },
        "opponent": opponent_info,
        "npcs_here": npcs_here,
        "voting_result": match.voting_result.model_dump() if match.voting_result else None,
    }


def _get_client_ip(request: Request) -> str:
    xff = request.headers.get("X-Forwarded-For")
    if xff:
        return xff.split(",")[0].strip()
    xri = request.headers.get("X-Real-IP")
    if xri:
        return xri.strip()
    return request.client.host if request.client else "unknown"


@router.post("/api/matches")
async def create_match(
    body: CreateMatchRequest,
    request: Request,
    coordinator: MatchCoordinator = Depends(get_coordinator),
) -> Dict[str, Any]:
    client_ip = _get_client_ip(request)
    if not await coordinator.store.check_ip_rate_limit(
        client_ip, scope="create", max_rpm=coordinator.settings.lobby_rate_limit_rpm
    ):
        raise HTTPException(status_code=429, detail="Too many match creation requests")
    match, player = await coordinator.create_match(
        body.player_name,
        solo_ai_opponent=body.solo_ai_opponent,
        groq_api_key=body.groq_api_key,
    )
    return {
        "match_id": match.match_id,
        "room_code": match.room_code,
        "player_id": player.player_id,
        "token": player.token,
        "state": _build_player_safe_snapshot(coordinator, match, player),
    }


@router.post("/api/matches/join")
async def join_match(
    body: JoinMatchRequest,
    request: Request,
    coordinator: MatchCoordinator = Depends(get_coordinator),
) -> Dict[str, Any]:
    client_ip = _get_client_ip(request)
    if not await coordinator.store.check_ip_rate_limit(client_ip, scope="join", max_rpm=30):
        raise HTTPException(status_code=429, detail="Too many join requests")
    try:
        match, player = await coordinator.join_match(
            body.room_code, body.player_name, groq_api_key=body.groq_api_key
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))
    return {
        "match_id": match.match_id,
        "room_code": match.room_code,
        "player_id": player.player_id,
        "token": player.token,
        "state": _build_player_safe_snapshot(coordinator, match, player),
    }


@router.get("/api/matches/{match_id}")
async def get_match_state(
    auth: tuple[MatchState, PlayerSession] = Depends(get_authenticated_player),
    coordinator: MatchCoordinator = Depends(get_coordinator),
) -> Dict[str, Any]:
    match, player = auth
    return _build_player_safe_snapshot(coordinator, match, player)


@router.post("/api/matches/{match_id}/draft/round1")
async def lock_draft_round_1(
    body: DraftCardsRequest,
    auth: tuple[MatchState, PlayerSession] = Depends(get_authenticated_player),
    coordinator: MatchCoordinator = Depends(get_coordinator),
) -> Dict[str, Any]:
    match, player = auth
    try:
        updated_match, updated_player = await coordinator.lock_draft_round_1(
            match.match_id, player.player_id, body.selected_card_ids
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))
    return _build_player_safe_snapshot(coordinator, updated_match, updated_player)


@router.post("/api/matches/{match_id}/draft")
async def submit_draft(
    body: DraftCardsRequest,
    auth: tuple[MatchState, PlayerSession] = Depends(get_authenticated_player),
    coordinator: MatchCoordinator = Depends(get_coordinator),
) -> Dict[str, Any]:
    match, player = auth
    try:
        updated_match, updated_player = await coordinator.submit_draft(
            match.match_id, player.player_id, body.selected_card_ids
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))
    return _build_player_safe_snapshot(coordinator, updated_match, updated_player)


@router.post("/api/matches/{match_id}/start")
async def start_match(
    auth: tuple[MatchState, PlayerSession] = Depends(get_authenticated_player),
    coordinator: MatchCoordinator = Depends(get_coordinator),
) -> Dict[str, Any]:
    match, player = auth
    try:
        updated = await coordinator.start_active_session(match.match_id)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))
    return _build_player_safe_snapshot(coordinator, updated, updated.players[player.player_id])


@router.post("/api/matches/{match_id}/move")
async def move_location(
    body: MoveLocationRequest,
    auth: tuple[MatchState, PlayerSession] = Depends(get_authenticated_player),
    coordinator: MatchCoordinator = Depends(get_coordinator),
) -> Dict[str, Any]:
    match, player = auth
    try:
        updated = await coordinator.move_player(match.match_id, player.player_id, body.location)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))
    return _build_player_safe_snapshot(coordinator, updated, updated.players[player.player_id])


@router.get("/api/matches/{match_id}/npcs/{npc_id}/history")
async def get_npc_history(
    npc_id: NpcId,
    auth: tuple[MatchState, PlayerSession] = Depends(get_authenticated_player),
    coordinator: MatchCoordinator = Depends(get_coordinator),
) -> Dict[str, Any]:
    """Returns ONLY this authenticated player's private conversation turns with this NPC."""
    match, player = auth
    npc_state = await coordinator.store.get_npc_state(match.match_id, npc_id, player.player_id)
    locked_by = match.npc_locked_by.get(npc_id.value)
    iv_status = (
        "locked_by_rival"
        if (locked_by and locked_by != player.player_id)
        else npc_state.interview_status.value
    )
    return {
        "npc_id": npc_id.value,
        "interview_status": iv_status,
        "questions_asked": len(npc_state.questions_asked_ids),
        "max_questions": npc_state.max_questions,
        "turns": [t.model_dump() for t in npc_state.recent_turns],
    }


@router.post("/api/matches/{match_id}/conclude")
async def conclude_match_early(
    auth: tuple[MatchState, PlayerSession] = Depends(get_authenticated_player),
    coordinator: MatchCoordinator = Depends(get_coordinator),
) -> Dict[str, Any]:
    """Allows concluding an ACTIVE court session (requires both human players in 2-player mode)."""
    match, player = auth
    try:
        updated = await coordinator.request_conclude_match(match.match_id, player.player_id)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))
    return _build_player_safe_snapshot(coordinator, updated, updated.players[player.player_id])


@router.websocket("/ws/{match_id}")
async def match_websocket(
    websocket: WebSocket,
    match_id: str,
    token: Optional[str] = Query(default=None),
    last_event_id: Optional[str] = Query(default=None),
) -> None:
    coordinator: MatchCoordinator = websocket.app.state.coordinator
    match = await coordinator.store.get_match(match_id)
    if not match:
        await websocket.close(code=4004)
        return

    await websocket.accept()
    player: Optional[PlayerSession] = None
    resume_event_id = last_event_id

    # Prefer first-frame auth so tokens stay out of URLs & server access logs
    if token:
        player = _resolve_player_from_token(match, token, coordinator.settings.jwt_secret)
    else:
        try:
            raw_auth = await asyncio.wait_for(websocket.receive_text(), timeout=5.0)
            if len(raw_auth) <= 4096:
                auth_data = json.loads(raw_auth)
                if auth_data.get("type") == "auth" and isinstance(auth_data.get("token"), str):
                    player = _resolve_player_from_token(
                        match, auth_data["token"], coordinator.settings.jwt_secret
                    )
                    resume_event_id = auth_data.get("last_event_id") or resume_event_id
        except Exception:
            player = None

    if not player:
        await websocket.close(code=4003)
        return

    WS_CONNECTIONS.inc()

    async def _pump_outbound() -> None:
        if resume_event_id:
            missed = await coordinator.store.get_missed_events(
                match_id, player.player_id, resume_event_id
            )
            for ev in missed:
                await websocket.send_text(ev.model_dump_json())

        latest_match = await coordinator.store.get_match(match_id)
        if latest_match and player.player_id in latest_match.players:
            snap = _build_player_safe_snapshot(
                coordinator, latest_match, latest_match.players[player.player_id]
            )
            await websocket.send_text(
                json.dumps({"type": "state_snapshot", "payload": snap})
            )

        async for envelope in coordinator.store.subscribe_player_events(
            match_id, player.player_id
        ):
            await websocket.send_text(envelope.model_dump_json())

    outbound_task = asyncio.create_task(_pump_outbound())
    try:
        while True:
            raw = await websocket.receive_text()
            if len(raw) > 4096:
                await websocket.send_text(
                    json.dumps({"type": "error", "payload": {"message": "Payload too large"}})
                )
                continue
            data = json.loads(raw)
            msg = WSIncomingMessage.model_validate(data)

            if msg.type == "heartbeat":
                latest = await coordinator.store.get_match(match_id)
                rem = coordinator.remaining_seconds(latest) if latest else 0
                await websocket.send_text(
                    json.dumps({"type": "heartbeat_ack", "payload": {"remaining_seconds": rem}})
                )
            elif msg.type == "move_location" and msg.location is not None:
                try:
                    await coordinator.move_player(
                        match_id, player.player_id, msg.location, client_seq=msg.client_seq
                    )
                except ValueError as exc:
                    await websocket.send_text(
                        json.dumps({"type": "error", "payload": {"message": str(exc)}})
                    )
            elif msg.type == "player_walk" and msg.pos_x is not None and msg.pos_y is not None:
                if await coordinator.store.check_rate_limit(match_id, player.player_id, scope="walk"):
                    await coordinator.update_player_walk(
                        match_id, player.player_id, msg.pos_x, msg.pos_y
                    )
            elif msg.type == "player_message" and msg.npc_id is not None and msg.text is not None:
                if len(msg.text) > 1500:
                    await websocket.send_text(
                        json.dumps({"type": "error", "payload": {"message": "Message exceeds 1500 chars"}})
                    )
                    continue
                mid = msg.message_id or uuid.uuid4().hex
                ok, info = await coordinator.enqueue_player_message(
                    match_id, player.player_id, msg.npc_id, mid, msg.text
                )
                if not ok:
                    await websocket.send_text(
                        json.dumps({"type": "error", "payload": {"message": info}})
                    )
    except WebSocketDisconnect:
        pass
    finally:
        outbound_task.cancel()
        WS_CONNECTIONS.dec()
