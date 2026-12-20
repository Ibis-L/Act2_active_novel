"""Asynchronous political information & rumour propagation along court relationships."""

from __future__ import annotations

import uuid
from typing import Dict, List, Tuple

from app.models.schemas import FactVisibility, NpcId, RumourEvent
from app.storage.store import InMemoryStore

# Directed political intelligence edges: source_npc -> [(target_npc, reliability)]
PROPAGATION_EDGES: Dict[NpcId, List[Tuple[NpcId, float]]] = {
    NpcId.DARIUS: [(NpcId.SERAPHINA, 0.85), (NpcId.ISOLDE, 0.75), (NpcId.ELOWEN, 0.55)],
    NpcId.ALDRIC: [(NpcId.CASSIAN, 0.90), (NpcId.SERAPHINA, 0.65)],
    NpcId.CASSIAN: [(NpcId.ALDRIC, 0.80)],
    NpcId.ISOLDE: [(NpcId.DARIUS, 0.70), (NpcId.ELOWEN, 0.60)],
    NpcId.SERAPHINA: [(NpcId.ALDRIC, 0.75), (NpcId.ELOWEN, 0.70), (NpcId.CASSIAN, 0.60)],
    NpcId.ELOWEN: [(NpcId.SERAPHINA, 0.70), (NpcId.ISOLDE, 0.65), (NpcId.DARIUS, 0.50)],
    NpcId.ROWAN: [],  # Rowan is completely independent
}


async def propagate_rumours(
    store: InMemoryStore,
    match_id: str,
    source_npc: NpcId,
    candidate_id: str,
    source_event_id: str,
    rumour_texts: List[str],
) -> List[RumourEvent]:
    """Propagate promises/discoveries asynchronously along believable political relationships."""
    if not rumour_texts or source_npc == NpcId.ROWAN:
        return []

    created: List[RumourEvent] = []
    targets = PROPAGATION_EDGES.get(source_npc, [])
    for text in rumour_texts[:2]:
        for target_npc, reliability in targets:
            rumour = RumourEvent(
                rumour_id=str(uuid.uuid4()),
                match_id=match_id,
                source_npc=source_npc,
                target_npc=target_npc,
                candidate_id=candidate_id,
                source_event_id=source_event_id,
                content=f"[Word from {source_npc.value.title()}]: {text}",
                reliability=reliability,
                visibility=FactVisibility.PUBLIC_RUMOUR,
                verified=reliability >= 0.8,
            )
            await store.add_rumour(rumour)
            created.append(rumour)
    return created
