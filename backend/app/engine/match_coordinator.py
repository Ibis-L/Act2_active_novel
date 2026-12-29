"""Authoritative Match Coordinator, 15-minute deadline watcher, and async NPC worker pipeline."""

from __future__ import annotations

import asyncio
import logging
import random
import secrets
import time
import uuid
from typing import Any, Dict, List, Optional, Tuple

logger = logging.getLogger("last_crown.coordinator")

from app.config import Settings
from app.engine.cards import (
    LEGACY_CARDS,
    assign_scandals_for_legacy,
    generate_draft_rounds,
)
from app.engine.context import assemble_npc_context
from app.engine.rumours import propagate_rumours
from app.engine.scoring import (
    apply_deterministic_delta,
    compute_final_voting,
    compute_initial_npc_score,
)
from app.llm.adapter import LLMAdapter
from app.metrics import ACTIVE_MATCHES, PLAYER_MESSAGES_TOTAL
from app.models.schemas import (
    CandidateProfile,
    ConversationTurn,
    FactType,
    FactVisibility,
    InterviewEvalResult,
    InterviewStatus,
    LocationId,
    MatchPhase,
    MatchState,
    MemoryFact,
    NPCCandidateState,
    NpcId,
    OFFICIAL_NPCS,
    PlayerSession,
    WSEventEnvelope,
)
from app.npcs.profiles import LOCATION_NPCS, NPC_DEFINITIONS
from app.npcs.questions import (
    QUESTIONS_BY_ID,
    pre_interview_weight,
    select_next_question,
    should_start_interview,
)
from app.security.auth import create_access_token
from app.security.guardrail import get_in_character_rejection, screen_player_input_async
from app.storage.store import InMemoryStore


class MatchCoordinator:
    """Owns authoritative match state, timers, worker pipelines, and idempotent finalisation."""

    def __init__(self, store: InMemoryStore, llm: LLMAdapter, settings: Settings) -> None:
        self.store = store
        self.llm = llm
        self.settings = settings
        self._finalise_locks: Dict[str, asyncio.Lock] = {}
        self._watcher_task: Optional[asyncio.Task[Any]] = None

    def start_watcher(self) -> None:
        if self._watcher_task is None:
            self._watcher_task = asyncio.create_task(self._deadline_loop())

    async def stop_watcher(self) -> None:
        if self._watcher_task is not None:
            self._watcher_task.cancel()
            try:
                await self._watcher_task
            except asyncio.CancelledError:
                pass
            self._watcher_task = None

    async def _deadline_loop(self) -> None:
        while True:
            try:
                now = time.time()
                due_ids = await self.store.get_due_matches(now)
                for mid in due_ids:
                    if await self.store.acquire_finalise_lease(mid):
                        await self.finalise_match(mid)

                matches = await self.store.list_active_matches()
                ACTIVE_MATCHES.set(len(matches))
                for m in matches:
                    if m.phase == MatchPhase.ACTIVE:
                        if m.end_timestamp is not None and now >= m.end_timestamp:
                            if await self.store.acquire_finalise_lease(m.match_id):
                                await self.finalise_match(m.match_id)
                        elif random.random() < 0.14:
                            # Strategic AI rival targets high-value chambers & negotiates
                            for pid, p in m.players.items():
                                if p.is_ai_opponent:
                                    target_loc, target_npc = await self._pick_strategic_ai_target(m, pid)
                                    if target_loc != p.current_location:
                                        await self.move_player(m.match_id, pid, target_loc)
                                    elif target_npc is not None:
                                        await self._simulate_ai_rival_turn(m, pid, target_npc)
            except Exception as exc:
                logger.warning("Deadline loop iteration failed: %s", exc)
            await asyncio.sleep(2.0)

    async def _pick_strategic_ai_target(
        self, match: MatchState, ai_player_id: str
    ) -> Tuple[LocationId, Optional[NpcId]]:
        """Choose the most advantageous NPC & chamber based on AI rival's Legacy & Scandal cards."""
        ai_player = match.players[ai_player_id]
        best_npc: Optional[NpcId] = None
        best_priority = -999.0

        for npc_id in OFFICIAL_NPCS:
            if match.npc_locked_by.get(npc_id.value):
                continue
            st = await self.store.get_npc_state(match.match_id, npc_id, ai_player_id)
            if st.interview_status in (
                InterviewStatus.COMPLETED,
                InterviewStatus.TERMINATED_HOSTILE,
                InterviewStatus.WON_OVER,
            ):
                continue
            priority = 2.0 - st.times_spoken * 0.6
            for leg in ai_player.profile.legacy_cards:
                if npc_id in leg.admired_by:
                    priority += 1.5
            for scan in ai_player.profile.scandal_cards:
                if npc_id.value in scan.relevant_npc_reactions:
                    priority += 1.0  # Address scandals early
            if priority > best_priority:
                best_priority = priority
                best_npc = npc_id

        if best_npc is None:
            return LocationId.THRONE_ROOM, None
        return NPC_DEFINITIONS[best_npc].location, best_npc

    async def _simulate_ai_rival_turn(
        self, match: MatchState, ai_player_id: str, npc_id: NpcId
    ) -> None:
        """Let the Solo AI rival make tailored arguments based on his actual cards and NPC domain."""
        ai_player = match.players[ai_player_id]
        admired_leg = [c.name for c in ai_player.profile.legacy_cards if npc_id in c.admired_by]
        relevant_scan = [
            s.name for s in ai_player.profile.scandal_cards if npc_id.value in s.relevant_npc_reactions
        ]
        if admired_leg:
            pitch = (
                f"I seek your support for the throne. My record as {admired_leg[0]} proves my "
                f"commitment to disciplined governance, accountability, and Eldoria's stability."
            )
        elif relevant_scan:
            pitch = (
                f"I accept full responsibility for {relevant_scan[0]}, and I pledge strict reform "
                f"and honour as we secure Eldoria's future."
            )
        else:
            pitch = (
                "I ask for your support in the succession. I pledge balanced treasury audits, "
                "loyal border defense, and fair justice for our villages."
            )
        await self.enqueue_player_message(
            match.match_id,
            ai_player_id,
            npc_id,
            f"ai_{uuid.uuid4().hex[:10]}",
            pitch,
        )

    async def _generate_unique_room_code(self) -> str:
        alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"
        for _ in range(25):
            code = "".join(secrets.choice(alphabet) for _ in range(6))
            if await self.store.get_match_by_room_code(code) is None:
                return code
        return secrets.token_hex(3).upper()

    @staticmethod
    def remaining_seconds(match: MatchState) -> int:
        if match.end_timestamp is None:
            return match.duration_seconds
        return max(0, int(match.end_timestamp - time.time()))

    async def _emit_to_player(
        self, match: MatchState, player_id: str, event_type: str, payload: Dict[str, Any]
    ) -> WSEventEnvelope:
        match.last_event_sequence += 1
        envelope = WSEventEnvelope(
            event_id=f"ev_{uuid.uuid4().hex[:12]}",
            match_id=match.match_id,
            type=event_type,
            sequence=match.last_event_sequence,
            payload=payload,
        )
        await self.store.publish_player_event(match.match_id, player_id, envelope)
        return envelope

    async def _emit_to_all_players(
        self, match: MatchState, event_type: str, payload: Dict[str, Any]
    ) -> None:
        for pid, p in match.players.items():
            if not p.is_ai_opponent:
                await self._emit_to_player(match, pid, event_type, payload)

    async def create_match(
        self,
        player_name: str,
        solo_ai_opponent: bool = False,
        groq_api_key: Optional[str] = None,
    ) -> Tuple[MatchState, PlayerSession]:
        match_id = f"match_{uuid.uuid4().hex[:10]}"
        room_code = await self._generate_unique_room_code()

        p1_id = f"p1_{uuid.uuid4().hex[:8]}"
        r1, r2 = generate_draft_rounds()
        p1 = PlayerSession(
            player_id=p1_id,
            display_name=player_name.strip(),
            token=create_access_token(match_id, p1_id, self.settings.jwt_secret),
            slot=1,
            profile=CandidateProfile(
                player_id=p1_id,
                display_name=player_name.strip(),
                draft_round_1=r1,
                draft_round_2=r2,
            ),
        )

        match = MatchState(
            match_id=match_id,
            room_code=room_code,
            phase=MatchPhase.DRAFTING if solo_ai_opponent else MatchPhase.LOBBY,
            duration_seconds=self.settings.match_duration_seconds,
            players={p1_id: p1},
            player_order=[p1_id],
        )

        if solo_ai_opponent:
            p2 = self._create_ai_rival()
            match.players[p2.player_id] = p2
            match.player_order.append(p2.player_id)

        await self.store.save_match(match)
        if groq_api_key and groq_api_key.strip():
            await self.store.set_player_groq_key(match_id, p1_id, groq_api_key.strip())
        return match, p1

    def _create_ai_rival(self) -> PlayerSession:
        p2_id = f"p2_ai_{uuid.uuid4().hex[:6]}"
        r1, r2 = generate_draft_rounds()
        selected = r1[:3] + r2[:2]
        scandals = assign_scandals_for_legacy(selected)
        return PlayerSession(
            player_id=p2_id,
            display_name="Prince Valen (AI Rival)",
            token=secrets.token_urlsafe(16),
            slot=2,
            is_ai_opponent=True,
            ready=True,
            profile=CandidateProfile(
                player_id=p2_id,
                display_name="Prince Valen (AI Rival)",
                legacy_cards=selected,
                scandal_cards=scandals,
                draft_round_1=r1,
                draft_round_2=r2,
                draft_completed=True,
            ),
        )

    async def join_match(
        self, room_code: str, player_name: str, groq_api_key: Optional[str] = None
    ) -> Tuple[MatchState, PlayerSession]:
        initial = await self.store.get_match_by_room_code(room_code)
        if not initial:
            raise ValueError("Match room not found")
        async with self.store.match_lock(initial.match_id):
            match = await self.store.get_match(initial.match_id)
            if not match:
                raise ValueError("Match room not found")
            if match.phase != MatchPhase.LOBBY or len(match.player_order) >= 2:
                raise ValueError("Match already has two candidates")

            p2_id = f"p2_{uuid.uuid4().hex[:8]}"
            r1, r2 = generate_draft_rounds()
            p2 = PlayerSession(
                player_id=p2_id,
                display_name=player_name.strip(),
                token=create_access_token(match.match_id, p2_id, self.settings.jwt_secret),
                slot=2,
                profile=CandidateProfile(
                    player_id=p2_id,
                    display_name=player_name.strip(),
                    draft_round_1=r1,
                    draft_round_2=r2,
                ),
            )
            match.players[p2_id] = p2
            match.player_order.append(p2_id)
            match.phase = MatchPhase.DRAFTING
            await self.store.save_match(match)
            if groq_api_key and groq_api_key.strip():
                await self.store.set_player_groq_key(match.match_id, p2_id, groq_api_key.strip())
            await self._emit_to_all_players(
                match,
                "match_phase_changed",
                {"phase": match.phase.value, "player_count": len(match.player_order)},
            )
            return match, p2

    async def lock_draft_round_1(
        self, match_id: str, player_id: str, selected_card_ids: List[str]
    ) -> Tuple[MatchState, PlayerSession]:
        """Lock Round 1 picks so the player cannot return to or modify Round 1."""
        async with self.store.match_lock(match_id):
            match = await self.store.get_match(match_id)
            if not match or player_id not in match.players:
                raise ValueError("Invalid match or player")
            if match.phase != MatchPhase.DRAFTING:
                raise ValueError("Drafting is no longer active")
            player = match.players[player_id]
            if player.profile.draft_completed or player.profile.draft_round_1_locked:
                raise ValueError("Round 1 is already locked and cannot be revisited or modified")

            round1_ids = {c.id for c in player.profile.draft_round_1}
            if len(selected_card_ids) > 5 or len(set(selected_card_ids)) != len(selected_card_ids):
                raise ValueError("Invalid Round 1 card selection")
            if any(cid not in round1_ids for cid in selected_card_ids):
                raise ValueError("Round 1 selection may only contain Round 1 cards")

            player.profile.draft_round_1_picks = list(selected_card_ids)
            player.profile.draft_round_1_locked = True
            await self.store.save_match(match)
            return match, player

    async def submit_draft(
        self, match_id: str, player_id: str, selected_card_ids: List[str]
    ) -> Tuple[MatchState, PlayerSession]:
        async with self.store.match_lock(match_id):
            match = await self.store.get_match(match_id)
            if not match or player_id not in match.players:
                raise ValueError("Invalid match or player")
            player = match.players[player_id]
            if player.profile.draft_completed:
                raise ValueError("Draft is already sealed and cannot be modified")

            round1_ids = {c.id for c in player.profile.draft_round_1}
            if player.profile.draft_round_1_locked:
                submitted_r1 = {cid for cid in selected_card_ids if cid in round1_ids}
                if submitted_r1 != set(player.profile.draft_round_1_picks):
                    raise ValueError("Round 1 selections are locked and cannot be modified")

            allowed = {c.id: c for c in (player.profile.draft_round_1 + player.profile.draft_round_2)}
            if len(set(selected_card_ids)) != 5 or any(cid not in allowed for cid in selected_card_ids):
                raise ValueError("Must select exactly 5 distinct Legacy Cards from your draft rounds")

            selected = [allowed[cid] for cid in selected_card_ids]
            scandals = assign_scandals_for_legacy(selected)
            player.profile.legacy_cards = selected
            player.profile.scandal_cards = scandals
            player.profile.draft_completed = True
            player.ready = True

            # Initialise baseline NPC scores concurrently (hidden from player!)
            init_tasks = [
                self.store.update_npc_state_atomic(
                    match_id,
                    npc_id,
                    player_id,
                    lambda s, val=compute_initial_npc_score(npc_id, player.profile): s.model_copy(
                        update={"raw_score": val}
                    ),
                )
                for npc_id in [*OFFICIAL_NPCS, NpcId.ROWAN]
            ]

            for pid, p in match.players.items():
                if p.is_ai_opponent and p.profile.draft_completed:
                    for npc_id in [*OFFICIAL_NPCS, NpcId.ROWAN]:
                        ai_score = compute_initial_npc_score(npc_id, p.profile)
                        rng = random.Random(f"{match_id}:{pid}:{npc_id.value}")
                        sim_bonus = round(rng.uniform(-0.8, 1.4), 2)
                        init_tasks.append(
                            self.store.update_npc_state_atomic(
                                match_id,
                                npc_id,
                                pid,
                                lambda s, val=round(ai_score + sim_bonus, 2): s.model_copy(
                                    update={"raw_score": val}
                                ),
                            )
                        )
            await asyncio.gather(*init_tasks)

            if len(match.player_order) == 2 and all(
                p.profile.draft_completed for p in match.players.values()
            ):
                match.phase = MatchPhase.PROLOGUE

            await self.store.save_match(match)
            if match.phase == MatchPhase.PROLOGUE:
                await self._emit_to_all_players(
                    match, "match_phase_changed", {"phase": match.phase.value}
                )
            return match, player

    async def start_active_session(self, match_id: str) -> MatchState:
        async with self.store.match_lock(match_id):
            match = await self.store.get_match(match_id)
            if not match:
                raise ValueError("Match not found")
            if match.phase != MatchPhase.PROLOGUE:
                raise ValueError(f"Match can only be started from prologue (current: {match.phase.value})")
            if len(match.player_order) < 2 or not all(
                p.profile.draft_completed for p in match.players.values()
            ):
                raise ValueError("Both candidates must complete drafting before starting")

            now = time.time()
            match.phase = MatchPhase.ACTIVE
            match.start_timestamp = now
            match.end_timestamp = now + match.duration_seconds
            match.rowan_location = random.choice(
                [LocationId.WAR_COUNCIL, LocationId.ROYAL_ARCHIVES, LocationId.ROYAL_GARDENS]
            )
            await self.store.register_match_deadline(match.match_id, match.end_timestamp)
            await self.store.save_match(match)
            await self._emit_to_all_players(
                match,
                "match_started",
                {
                    "phase": match.phase.value,
                    "start_timestamp": match.start_timestamp,
                    "end_timestamp": match.end_timestamp,
                    "duration_seconds": match.duration_seconds,
                    "rowan_location": match.rowan_location.value,
                },
            )
            return match

    async def request_conclude_match(self, match_id: str, player_id: str) -> MatchState:
        """Allow concluding only from ACTIVE, requiring both human players in 2-player mode."""
        async with self.store.match_lock(match_id):
            match = await self.store.get_match(match_id)
            if not match or player_id not in match.players:
                raise ValueError("Invalid match or player")
            if match.phase != MatchPhase.ACTIVE:
                raise ValueError(f"Cannot conclude match from phase '{match.phase.value}'")

            if player_id not in match.conclude_votes:
                match.conclude_votes.append(player_id)
                await self.store.save_match(match)

            human_ids = [pid for pid, p in match.players.items() if not p.is_ai_opponent]
            if all(hid in match.conclude_votes for hid in human_ids):
                # Both human players agree (or solo human) -> finalise outside or inside
                pass
            else:
                await self._emit_to_all_players(
                    match,
                    "conclude_requested",
                    {
                        "requested_by": match.players[player_id].display_name,
                        "conclude_votes": match.conclude_votes,
                    },
                )
                return match

        return await self.finalise_match(match_id)

    async def move_player(
        self,
        match_id: str,
        player_id: str,
        location: LocationId,
        client_seq: Optional[int] = None,
    ) -> MatchState:
        match = await self.store.get_match(match_id)
        if not match or player_id not in match.players:
            raise ValueError("Invalid match or player")
        if match.phase != MatchPhase.ACTIVE:
            raise ValueError("Navigation is only allowed during active court session")

        mover = match.players[player_id]
        from_loc = mover.current_location
        mover.current_location = location
        mover.pos_x = 480.0
        mover.pos_y = 400.0
        if random.random() < 0.35:
            match.rowan_location = random.choice(
                [LocationId.THRONE_ROOM, LocationId.WAR_COUNCIL, LocationId.ROYAL_ARCHIVES, LocationId.ROYAL_GARDENS]
            )
        await self.store.save_match(match)

        if not mover.is_ai_opponent:
            npcs_here = [
                {
                    "id": nid.value,
                    "name": NPC_DEFINITIONS[nid].name,
                    "title": NPC_DEFINITIONS[nid].title,
                    "opening_line": NPC_DEFINITIONS[nid].opening_line,
                    "personality": NPC_DEFINITIONS[nid].personality,
                }
                for nid in LOCATION_NPCS.get(location, [])
            ]
            if match.rowan_location == location:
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
            await self._emit_to_player(
                match,
                player_id,
                "location_changed",
                {
                    "location": location.value,
                    "npcs_present": [n.value for n in LOCATION_NPCS[location]],
                    "npcs_here": npcs_here,
                    "rowan_present": match.rowan_location == location,
                    "client_seq": client_seq,
                },
            )

        for other_id, other in match.players.items():
            if other_id != player_id and not other.is_ai_opponent:
                await self._emit_to_player(
                    match,
                    other_id,
                    "rival_presence",
                    {
                        "display_name": mover.display_name,
                        "location": location.value,
                        "from_location": from_loc.value,
                        "x": mover.pos_x,
                        "y": mover.pos_y,
                    },
                )
        return match

    async def update_player_walk(
        self, match_id: str, player_id: str, x: float, y: float
    ) -> None:
        match = await self.store.get_match(match_id)
        if not match or player_id not in match.players or match.phase != MatchPhase.ACTIVE:
            return
        mover = match.players[player_id]
        mover.pos_x = max(40.0, min(920.0, x))
        mover.pos_y = max(140.0, min(500.0, y))
        await self.store.save_match(match)

        for other_id, other in match.players.items():
            if other_id != player_id and not other.is_ai_opponent:
                await self._emit_to_player(
                    match,
                    other_id,
                    "rival_presence",
                    {
                        "display_name": mover.display_name,
                        "location": mover.current_location.value,
                        "from_location": mover.current_location.value,
                        "x": mover.pos_x,
                        "y": mover.pos_y,
                    },
                )

    async def enqueue_player_message(
        self, match_id: str, player_id: str, npc_id: NpcId, message_id: str, text: str
    ) -> Tuple[bool, str]:
        """Step 1-3 of pipeline: validate, rate-limit, dedup, enqueue to partitioned stream."""
        match = await self.store.get_match(match_id)
        if not match or player_id not in match.players:
            return False, "Invalid match or player"
        if match.phase != MatchPhase.ACTIVE or self.remaining_seconds(match) <= 0:
            return False, "The 15-minute court session has ended"

        player = match.players[player_id]
        # Verify player is in the NPC's location
        if npc_id == NpcId.ROWAN:
            if player.current_location != match.rowan_location:
                return False, "Sir Rowan is not in your current location"
        else:
            if npc_id not in LOCATION_NPCS.get(player.current_location, []):
                return False, f"{NPC_DEFINITIONS[npc_id].name} is not in this chamber"

        has_byok = await self.store.has_player_groq_key(match_id, player_id)
        allowed = await self.store.check_rate_limit(
            match_id, player_id, scope="byok_msg" if has_byok else "msg"
        )
        if not allowed:
            PLAYER_MESSAGES_TOTAL.labels(npc_id=npc_id.value, status="rate_limited").inc()
            return False, "Please wait a moment before addressing the court again"

        is_new = await self.store.mark_message_idempotent(match_id, message_id)
        if not is_new:
            return False, "Duplicate message ignored"

        event = {
            "event_id": f"msg_{uuid.uuid4().hex[:12]}",
            "match_id": match_id,
            "player_id": player_id,
            "npc_id": npc_id.value,
            "message_id": message_id,
            "text": text.strip(),
            "timestamp": time.time(),
        }
        await self.store.enqueue_npc_event(match_id, npc_id, event, self._process_npc_event)
        PLAYER_MESSAGES_TOTAL.labels(npc_id=npc_id.value, status="enqueued").inc()
        return True, event["event_id"]

    async def _process_npc_event(self, event: Dict[str, Any]) -> None:
        """Steps 4-9: Guardrail -> Context -> LLM Inference -> Validation -> Atomic Update -> Broadcast."""
        match_id = event["match_id"]
        player_id = event["player_id"]
        npc_id = NpcId(event["npc_id"])
        text = event["text"]
        event_id = event["event_id"]

        match = await self.store.get_match(match_id)
        if not match or player_id not in match.players:
            return
        if match.phase != MatchPhase.ACTIVE:
            return
        player = match.players[player_id]

        # Step 4: Two-stage Security Guardrail
        guard = await screen_player_input_async(text, self.llm)
        if guard.flagged:
            await self.store.log_security_event(
                match_id, player_id, npc_id.value, guard.category, guard.reason, text
            )
            rejection = get_in_character_rejection(npc_id)
            await self._emit_to_player(
                match,
                player_id,
                "npc_response",
                {
                    "npc_id": npc_id.value,
                    "npc_name": NPC_DEFINITIONS[npc_id].name,
                    "dialogue": rejection,
                    "guardrail_flagged": True,
                    "message_id": event["message_id"],
                },
            )
            return

        # Step 4.5: Check match-level NPC lockout (+10 won over by rival) or prior interview state
        npc_state = await self.store.get_npc_state(match_id, npc_id, player_id)
        locked_by = match.npc_locked_by.get(npc_id.value)
        if locked_by and locked_by != player_id:
            refusal = (
                "My mind is already decided for this succession, Your Highness. "
                "We need not speak further—spend your remaining minutes elsewhere in the castle."
            )
            await self._emit_to_player(
                match,
                player_id,
                "npc_response",
                {
                    "npc_id": npc_id.value,
                    "npc_name": NPC_DEFINITIONS[npc_id].name,
                    "dialogue": refusal,
                    "message_id": event["message_id"],
                    "interview_status": "locked_by_rival",
                },
            )
            return

        if npc_state.interview_status == InterviewStatus.TERMINATED_HOSTILE:
            rude_reply = (
                "I already dismissed you from my chamber, Highness. "
                "Do not waste my breath—you have shown yourself unfit to rule."
            )
            await self._emit_to_player(
                match,
                player_id,
                "npc_response",
                {
                    "npc_id": npc_id.value,
                    "npc_name": NPC_DEFINITIONS[npc_id].name,
                    "dialogue": rude_reply,
                    "message_id": event["message_id"],
                    "interview_status": npc_state.interview_status.value,
                },
            )
            return

        if npc_state.interview_status in (InterviewStatus.WON_OVER, InterviewStatus.COMPLETED):
            done_reply = (
                "You already hold my pledge, Your Highness. Go convince the rest of the court."
                if npc_state.interview_status == InterviewStatus.WON_OVER
                else "Very good, Your Highness—we have spoken enough for now. We shall meet again in the Throne Room."
            )
            await self._emit_to_player(
                match,
                player_id,
                "npc_response",
                {
                    "npc_id": npc_id.value,
                    "npc_name": NPC_DEFINITIONS[npc_id].name,
                    "dialogue": done_reply,
                    "message_id": event["message_id"],
                    "interview_status": npc_state.interview_status.value,
                },
            )
            return

        # Step 5: Context Assembly (outside any lock!)
        player_groq_key = await self.store.get_player_groq_key(match_id, player_id)
        remaining = self.remaining_seconds(match)
        has_facts = any(f.match_id == match_id for f in getattr(self.store, "_memory_facts", ()))
        q_emb = await self.llm.embed_text(text) if has_facts else None
        system_prompt, messages = await assemble_npc_context(
            self.store,
            match_id,
            npc_id,
            player.profile,
            npc_state,
            text,
            remaining,
            query_embedding=q_emb,
        )

        async def on_token(tok: str) -> None:
            await self._emit_to_player(
                match,
                player_id,
                "npc_token",
                {
                    "npc_id": npc_id.value,
                    "message_id": event["message_id"],
                    "token": tok,
                },
            )

        # === BRANCH A: Formal Interview In Progress ===
        if npc_state.interview_status == InterviewStatus.IN_INTERVIEW:
            elapsed = time.time() - (npc_state.interview_started_at or time.time())
            if elapsed >= npc_state.interview_duration_seconds:
                updated_state = await self.store.update_npc_state_atomic(
                    match_id,
                    npc_id,
                    player_id,
                    lambda s: s.model_copy(
                        update={"interview_status": InterviewStatus.COMPLETED, "current_question_id": None}
                    ),
                )
                timeout_msg = (
                    "Thank you for your candour, Your Highness. I have a clear measure of your mind now—"
                    "go speak with the rest of the court, and have a pleasant evening."
                )
                await self._emit_to_player(
                    match,
                    player_id,
                    "npc_response",
                    {
                        "npc_id": npc_id.value,
                        "npc_name": NPC_DEFINITIONS[npc_id].name,
                        "dialogue": timeout_msg,
                        "message_id": event["message_id"],
                        "interview_status": updated_state.interview_status.value,
                        "questions_asked": len(updated_state.questions_asked_ids),
                        "max_questions": updated_state.max_questions,
                    },
                )
                return

            curr_q = QUESTIONS_BY_ID.get(npc_state.current_question_id or "")
            eval_res = await self.llm.evaluate_interview_answer(
                npc_id=npc_id,
                question_prompt=curr_q.prompt if curr_q else "State your vision for Eldoria.",
                rubric=curr_q.rubric if curr_q else "Evaluate clarity, competence, and accountability.",
                player_answer=text,
                prior_promises=npc_state.promises_made,
                groq_api_key_override=player_groq_key,
            )

            # Calculate prospective score to determine outcome
            cur_val = npc_state.rowan_respect if npc_id == NpcId.ROWAN else npc_state.raw_score
            prospective_score = max(
                self.settings.raw_score_min,
                min(self.settings.raw_score_max, round(cur_val + eval_res.score_delta, 2)),
            )

            next_q = None
            if prospective_score < -5.0:
                outcome = "terminated_hostile"
                next_status = InterviewStatus.TERMINATED_HOSTILE
            elif prospective_score >= 10.0:
                outcome = "won_over"
                next_status = InterviewStatus.WON_OVER
                if npc_id != NpcId.ROWAN:
                    match.npc_locked_by[npc_id.value] = player_id
            elif len(npc_state.questions_asked_ids) >= npc_state.max_questions:
                outcome = "completed"
                next_status = InterviewStatus.COMPLETED
            else:
                next_q = select_next_question(
                    npc_id,
                    player.profile,
                    npc_state,
                    seed=f"{match_id}:{player_id}:{event_id}",
                )
                if next_q is None:
                    outcome = "completed"
                    next_status = InterviewStatus.COMPLETED
                else:
                    outcome = "continue"
                    next_status = InterviewStatus.IN_INTERVIEW

            reply_text = await self.llm.generate_interview_reaction(
                npc_id=npc_id,
                system_prompt=system_prompt,
                player_answer=text,
                eval_result=eval_res,
                next_question_prompt=next_q.prompt if next_q else None,
                outcome=outcome,
                on_token=on_token,
                groq_api_key_override=player_groq_key,
                conversation_history=messages,
            )

            def _mutate_interview(current: NPCCandidateState) -> NPCCandidateState:
                if current.npc_id == NpcId.ROWAN:
                    current.rowan_respect = prospective_score
                else:
                    current.raw_score = prospective_score
                current.times_spoken += 1
                current.interview_status = next_status
                current.current_question_id = next_q.id if next_q else None
                if next_q and next_q.id not in current.questions_asked_ids:
                    current.questions_asked_ids.append(next_q.id)
                for p in eval_res.detected_promises:
                    if p not in current.promises_made:
                        current.promises_made.append(p)
                for c in eval_res.detected_contradictions:
                    if c not in current.contradictions_noted:
                        current.contradictions_noted.append(c)
                current.recent_turns.append(ConversationTurn(turn_id=event_id, role="player", text=text))
                current.recent_turns.append(
                    ConversationTurn(turn_id=f"npc_{uuid.uuid4().hex[:8]}", role="npc", text=reply_text)
                )
                max_turns = self.settings.hot_memory_turns * 2
                if len(current.recent_turns) > max_turns:
                    current.recent_turns = current.recent_turns[-max_turns:]
                return current

            updated_state = await self.store.update_npc_state_atomic(
                match_id, npc_id, player_id, _mutate_interview
            )

            for prom in eval_res.detected_promises[:2]:
                await self.store.add_memory_fact(
                    MemoryFact(
                        fact_id=f"prom_{uuid.uuid4().hex[:10]}",
                        match_id=match_id,
                        npc_id=npc_id.value,
                        source_player_id=player_id,
                        visibility=FactVisibility.PRIVATE,
                        fact_type=FactType.PROMISE,
                        content=prom,
                        source_event_id=event_id,
                        embedding=await self.llm.embed_text(prom),
                    )
                )
            if eval_res.rumour_candidates:
                asyncio.create_task(
                    propagate_rumours(
                        self.store, match_id, npc_id, player_id, event_id, eval_res.rumour_candidates
                    )
                )
            await self.store.save_match(match)
            iv_rem = max(
                0,
                int(
                    (updated_state.interview_started_at or time.time())
                    + updated_state.interview_duration_seconds
                    - time.time()
                ),
            )
            await self._emit_to_player(
                match,
                player_id,
                "npc_response",
                {
                    "npc_id": npc_id.value,
                    "npc_name": NPC_DEFINITIONS[npc_id].name,
                    "dialogue": reply_text,
                    "message_id": event["message_id"],
                    "times_spoken": updated_state.times_spoken,
                    "interview_status": updated_state.interview_status.value,
                    "questions_asked": len(updated_state.questions_asked_ids),
                    "max_questions": updated_state.max_questions,
                    "interview_remaining_seconds": iv_rem,
                    "ai_fallback": self.llm.settings.llm_provider.lower() == "fallback",
                },
            )
            return

        # === BRANCH B: Pre-Interview (Small Talk -> Transition to Formal Interview) ===
        trigger_interview = should_start_interview(npc_id, text, npc_state.pre_interview_turns)
        if trigger_interview:
            first_q = select_next_question(
                npc_id, player.profile, npc_state, seed=f"{match_id}:{player_id}:{event_id}"
            )
            if first_q:
                intro_dialogue = await self.llm.generate_interview_reaction(
                    npc_id=npc_id,
                    system_prompt=system_prompt,
                    player_answer=text,
                    eval_result=InterviewEvalResult(
                        score_delta=0.0,
                        answer_quality="solid",
                        critique_reason="Natural transition from opening conversation.",
                    ),
                    next_question_prompt=first_q.prompt,
                    outcome="start",
                    on_token=on_token,
                    groq_api_key_override=player_groq_key,
                    conversation_history=messages,
                )
            else:
                intro_dialogue = "Let us speak plainly of the succession, Your Highness."
                await self.llm._stream_text(intro_dialogue, on_token)

            def _start_iv(current: NPCCandidateState) -> NPCCandidateState:
                current.interview_status = InterviewStatus.IN_INTERVIEW
                current.interview_started_at = time.time()
                current.times_spoken += 1
                if first_q:
                    current.current_question_id = first_q.id
                    current.questions_asked_ids.append(first_q.id)
                current.recent_turns.append(ConversationTurn(turn_id=event_id, role="player", text=text))
                current.recent_turns.append(
                    ConversationTurn(turn_id=f"npc_{uuid.uuid4().hex[:8]}", role="npc", text=intro_dialogue)
                )
                return current

            updated_state = await self.store.update_npc_state_atomic(
                match_id, npc_id, player_id, _start_iv
            )
            await self.store.save_match(match)
            await self._emit_to_player(
                match,
                player_id,
                "npc_response",
                {
                    "npc_id": npc_id.value,
                    "npc_name": NPC_DEFINITIONS[npc_id].name,
                    "dialogue": intro_dialogue,
                    "message_id": event["message_id"],
                    "times_spoken": updated_state.times_spoken,
                    "interview_status": updated_state.interview_status.value,
                    "questions_asked": len(updated_state.questions_asked_ids),
                    "max_questions": updated_state.max_questions,
                    "interview_remaining_seconds": updated_state.interview_duration_seconds,
                },
            )
            return

        # Pre-interview small talk (low impact on score)
        llm_resp = await self.llm.generate_structured_dialogue(
            npc_id=npc_id,
            system_prompt=system_prompt,
            messages=messages,
            player_text=text,
            scandal_ids=[s.id for s in player.profile.scandal_cards],
            legacy_ids=[c.id for c in player.profile.legacy_cards],
            on_token=on_token,
            groq_api_key_override=player_groq_key,
        )

        # Scale down pre-interview sentiment impact according to NPC nature
        w = pre_interview_weight(npc_id)
        llm_resp.sentiment_delta = int(round(llm_resp.sentiment_delta * w))

        # Step 8: Atomic Deterministic Game-State Update (outside slow LLM call!)
        def _mutate(current: NPCCandidateState) -> NPCCandidateState:
            updated, _ = apply_deterministic_delta(current, llm_resp, text, self.settings)
            updated.pre_interview_turns += 1
            updated.recent_turns.append(
                ConversationTurn(turn_id=event_id, role="player", text=text)
            )
            updated.recent_turns.append(
                ConversationTurn(
                    turn_id=f"npc_{uuid.uuid4().hex[:8]}",
                    role="npc",
                    text=llm_resp.dialogue,
                )
            )
            # Keep hot memory bounded
            max_turns = self.settings.hot_memory_turns * 2
            if len(updated.recent_turns) > max_turns:
                updated.recent_turns = updated.recent_turns[-max_turns:]
            return updated

        updated_state = await self.store.update_npc_state_atomic(
            match_id, npc_id, player_id, _mutate
        )

        # Step 9: Persist memories, rumours & broadcast final message (never exposing raw scores!)
        for mem in llm_resp.memory_candidates[:2]:
            await self.store.add_memory_fact(
                MemoryFact(
                    fact_id=f"mem_{uuid.uuid4().hex[:10]}",
                    match_id=match_id,
                    npc_id=npc_id.value,
                    source_player_id=player_id,
                    visibility=FactVisibility.PRIVATE,
                    fact_type=FactType.OBSERVATION,
                    content=mem,
                    source_event_id=event_id,
                    embedding=await self.llm.embed_text(mem),
                )
            )
        for prom in llm_resp.detected_promises[:2]:
            await self.store.add_memory_fact(
                MemoryFact(
                    fact_id=f"prom_{uuid.uuid4().hex[:10]}",
                    match_id=match_id,
                    npc_id=npc_id.value,
                    source_player_id=player_id,
                    visibility=FactVisibility.PRIVATE,
                    fact_type=FactType.PROMISE,
                    content=prom,
                    source_event_id=event_id,
                    embedding=await self.llm.embed_text(prom),
                )
            )

        if llm_resp.rumour_candidates:
            asyncio.create_task(
                propagate_rumours(
                    self.store,
                    match_id,
                    npc_id,
                    player_id,
                    event_id,
                    llm_resp.rumour_candidates,
                )
            )

        if updated_state.times_spoken > 0 and updated_state.times_spoken % self.settings.summarise_every_turns == 0:
            asyncio.create_task(self._summarise_async(match_id, npc_id, player_id, updated_state))

        await self.store.save_match(match)
        await self._emit_to_player(
            match,
            player_id,
            "npc_response",
            {
                "npc_id": npc_id.value,
                "npc_name": NPC_DEFINITIONS[npc_id].name,
                "dialogue": llm_resp.dialogue,
                "message_id": event["message_id"],
                "times_spoken": updated_state.times_spoken,
                "ai_fallback": llm_resp.used_fallback,
            },
        )

    async def _summarise_async(
        self, match_id: str, npc_id: NpcId, player_id: str, state: NPCCandidateState
    ) -> None:
        turns = [
            {"role": "user" if t.role == "player" else "assistant", "content": t.text}
            for t in state.recent_turns
        ]
        res = await self.llm.summarise_conversation(npc_id, turns)
        await self.store.update_npc_state_atomic(
            match_id,
            npc_id,
            player_id,
            lambda s: s.model_copy(update={"compact_summary": res.summary}),
        )
        for fact in res.extracted_facts[:3]:
            ftype = FactType.OBSERVATION
            if fact.get("type") == "promise":
                ftype = FactType.PROMISE
            elif fact.get("type") == "contradiction":
                ftype = FactType.CONTRADICTION
            await self.store.add_memory_fact(
                MemoryFact(
                    fact_id=f"sum_{uuid.uuid4().hex[:10]}",
                    match_id=match_id,
                    npc_id=npc_id.value,
                    source_player_id=player_id,
                    visibility=FactVisibility.PRIVATE,
                    fact_type=ftype,
                    content=fact.get("content", ""),
                    source_event_id="summarisation",
                )
            )

    async def finalise_match(self, match_id: str) -> MatchState:
        """Idempotent match finalisation: computes influence-adjusted votes and Rowan tie-break."""
        lock = self._finalise_locks.setdefault(match_id, asyncio.Lock())
        async with lock:
            match = await self.store.get_match(match_id)
            if not match:
                raise ValueError("Match not found")
            if match.finalised and match.voting_result is not None:
                return match

            match.phase = MatchPhase.FINALISING
            pairs = [
                (npc_id, pid)
                for pid in match.player_order
                for npc_id in [*OFFICIAL_NPCS, NpcId.ROWAN]
            ]
            states_list = await asyncio.gather(
                *[self.store.get_npc_state(match_id, npc_id, pid) for npc_id, pid in pairs]
            )
            npc_states: Dict[Tuple[str, str], NPCCandidateState] = {
                (npc_id.value, pid): st for (npc_id, pid), st in zip(pairs, states_list)
            }

            voting_result = compute_final_voting(match, npc_states)
            match.voting_result = voting_result
            match.finalised = True
            match.phase = MatchPhase.COMPLETED
            await self.store.clear_match_deadline(match_id)
            await self.store.delete_match_groq_keys(match_id)
            await self.store.save_match(match)

            await self._emit_to_all_players(
                match,
                "match_completed",
                {"voting_result": voting_result.model_dump()},
            )
            asyncio.create_task(self._delayed_cleanup(match_id, delay_seconds=120.0))
            return match

    async def _delayed_cleanup(self, match_id: str, delay_seconds: float = 120.0) -> None:
        """Delete all match state, memories, and DB records after players finish viewing the ceremony."""
        try:
            await asyncio.sleep(delay_seconds)
            await self.store.cleanup_match_data(match_id)
        except asyncio.CancelledError:
            pass
        except Exception as exc:
            logger.warning("Delayed cleanup failed for %s: %s", match_id, exc)
