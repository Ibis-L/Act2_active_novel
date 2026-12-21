"""Live Redis + PostgreSQL/pgvector restart-recovery integration test."""

from __future__ import annotations

import asyncio
import os
import sys
from pathlib import Path

import pytest

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app.config import Settings
from app.engine.match_coordinator import MatchCoordinator
from app.llm.adapter import LLMAdapter
from app.models.schemas import FactType, FactVisibility, LocationId, MemoryFact, NpcId
from app.storage.store import RedisPostgresStore


@pytest.mark.skipif(
    os.getenv("RUN_LIVE_DB_TESTS") != "1",
    reason="Set RUN_LIVE_DB_TESTS=1 with live Redis and PostgreSQL/pgvector",
)
def test_redis_postgres_restart_recovery() -> None:
    asyncio.run(_async_test_redis_postgres_restart_recovery())


async def _async_test_redis_postgres_restart_recovery() -> None:
    settings = Settings(
        use_inmemory_store=False,
        llm_provider="fallback",
        redis_url=os.getenv("REDIS_URL", "redis://localhost:6379/0"),
        database_url=os.getenv(
            "DATABASE_URL", "postgresql+asyncpg://crown:crownpass@localhost:5432/last_crown"
        ),
    )

    # Instance 1: create match, draft, start, talk to Aldric, store pgvector memory
    store1 = RedisPostgresStore(settings)
    await store1.init()
    health = await store1.health_check()
    assert health["redis"] is True
    assert health["postgres"] is True

    coord1 = MatchCoordinator(store1, LLMAdapter(settings), settings)
    match, p1 = await coord1.create_match("Prince Damian", solo_ai_opponent=True)
    picks = [c.id for c in p1.profile.draft_round_1[:3] + p1.profile.draft_round_2[:2]]
    await coord1.submit_draft(match.match_id, p1.player_id, picks)
    await coord1.start_active_session(match.match_id)
    await coord1.move_player(match.match_id, p1.player_id, LocationId.WAR_COUNCIL)
    await coord1.enqueue_player_message(
        match.match_id,
        p1.player_id,
        NpcId.ALDRIC,
        "restart_msg_1",
        "I pledge to audit the royal treasury and protect northern grain reserves.",
    )
    await asyncio.sleep(0.6)
    await store1.add_memory_fact(
        MemoryFact(
            fact_id=f"mem_restart_{match.match_id}",
            match_id=match.match_id,
            npc_id=NpcId.ALDRIC.value,
            source_player_id=p1.player_id,
            visibility=FactVisibility.PRIVATE,
            fact_type=FactType.PROMISE,
            content="Damian pledged to audit the royal treasury",
            source_event_id="restart_msg_1",
        )
    )
    await store1.close()

    # Instance 2: simulate full process restart -> verify zero lost state
    store2 = RedisPostgresStore(settings)
    await store2.init()
    recovered_by_code = await store2.get_match_by_room_code(match.room_code)
    assert recovered_by_code is not None
    assert recovered_by_code.match_id == match.match_id

    recovered_npc = await store2.get_npc_state(match.match_id, NpcId.ALDRIC, p1.player_id)
    assert recovered_npc.times_spoken >= 1
    assert len(recovered_npc.recent_turns) >= 2

    facts = await store2.query_memory_facts(
        match.match_id, NpcId.ALDRIC, p1.player_id, "audit royal treasury", top_k=3
    )
    assert len(facts) >= 1
    await store2.close()
