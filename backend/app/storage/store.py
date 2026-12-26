"""Dual-mode storage layer: In-Memory (dev/test) and Redis + PostgreSQL/pgvector (production)."""

from __future__ import annotations

import asyncio
import hashlib
import json
import logging
import math
import time
import uuid
from collections import defaultdict
from contextlib import asynccontextmanager
from typing import Any, AsyncIterator, Callable, Dict, List, Optional, Tuple
from cryptography.fernet import Fernet

from app.config import Settings
from app.models.schemas import (
    FactType,
    FactVisibility,
    MatchState,
    MemoryFact,
    NPCCandidateState,
    NpcId,
    RumourEvent,
    WSEventEnvelope,
)

logger = logging.getLogger("last_crown.store")

# Atomic token-bucket Lua script for Redis
_RATE_LIMIT_LUA = """
local key = KEYS[1]
local max_tokens = tonumber(ARGV[1])
local refill_seconds = tonumber(ARGV[2])
local now = tonumber(ARGV[3])

local data = redis.call("HMGET", key, "tokens", "last_ts")
local tokens = tonumber(data[1])
local last_ts = tonumber(data[2])

if tokens == nil then
  tokens = max_tokens
  last_ts = now
else
  local elapsed = math.max(0, now - last_ts)
  local added = elapsed / refill_seconds
  tokens = math.min(max_tokens, tokens + added)
  last_ts = now
end

local allowed = 0
if tokens >= 1.0 then
  tokens = tokens - 1.0
  allowed = 1
end

redis.call("HMSET", key, "tokens", tokens, "last_ts", last_ts)
redis.call("EXPIRE", key, math.ceil(max_tokens * refill_seconds * 2))
return {allowed, tostring(tokens)}
"""


def _cosine_similarity(a: List[float], b: List[float]) -> float:
    if not a or not b or len(a) != len(b):
        return 0.0
    dot = sum(x * y for x, y in zip(a, b))
    na = math.sqrt(sum(x * x for x in a))
    nb = math.sqrt(sum(y * y for y in b))
    if na == 0.0 or nb == 0.0:
        return 0.0
    return dot / (na * nb)


def simple_text_embedding(text: str, dims: int = 64) -> List[float]:
    """Process-stable deterministic n-gram embedding using blake2b (safe across restarts)."""
    vec = [0.0] * dims
    cleaned = text.lower().strip()
    if not cleaned:
        return vec
    for i in range(len(cleaned)):
        gram = cleaned[i : i + 3].encode("utf-8")
        digest = hashlib.blake2b(gram, digest_size=4).digest()
        idx = int.from_bytes(digest, "big") % dims
        vec[idx] += 1.0
    norm = math.sqrt(sum(v * v for v in vec)) or 1.0
    return [round(v / norm, 6) for v in vec]


class InMemoryStore:
    """Thread/async-safe in-memory store mirroring Redis + PostgreSQL semantics."""

    def __init__(self, settings: Settings) -> None:
        self.settings = settings
        self._matches: Dict[str, MatchState] = {}
        self._room_codes: Dict[str, str] = {}
        self._match_locks: Dict[str, asyncio.Lock] = defaultdict(asyncio.Lock)
        self._npc_states: Dict[Tuple[str, str, str], NPCCandidateState] = {}
        self._npc_locks: Dict[Tuple[str, str, str], asyncio.Lock] = defaultdict(asyncio.Lock)
        self._rate_buckets: Dict[str, Tuple[float, float]] = {}
        self._seen_messages: Dict[str, float] = {}
        self._memory_facts: List[MemoryFact] = []
        self._rumours: List[RumourEvent] = []
        self._security_logs: List[Dict[str, Any]] = []
        self._event_history: Dict[str, List[WSEventEnvelope]] = defaultdict(list)
        self._subscribers: Dict[str, List[asyncio.Queue[WSEventEnvelope]]] = defaultdict(list)
        self._stream_queues: Dict[Tuple[str, str], asyncio.Queue[Dict[str, Any]]] = {}
        self._stream_workers: Dict[Tuple[str, str], asyncio.Task[Any]] = {}
        self._deadlines: Dict[str, float] = {}
        self._player_groq_keys: Dict[Tuple[str, str], str] = {}
        raw_fernet = (settings.byok_encryption_key or "").strip().encode("utf-8")
        self._fernet = Fernet(raw_fernet if raw_fernet else Fernet.generate_key())

    async def init(self) -> None:
        return None

    async def close(self) -> None:
        for task in self._stream_workers.values():
            task.cancel()
        self._stream_workers.clear()

    async def health_check(self) -> Dict[str, Any]:
        return {"mode": "inmemory", "redis": True, "postgres": True}

    @asynccontextmanager
    async def match_lock(self, match_id: str) -> AsyncIterator[None]:
        async with self._match_locks[match_id]:
            yield

    # --- Rate limiting & idempotency ---

    async def check_rate_limit(self, match_id: str, player_id: str, scope: str = "msg") -> bool:
        key = f"rl:{scope}:{match_id}:{player_id}"
        now = time.monotonic()
        if scope == "byok_msg":
            max_tokens, refill_sec = 10.0, 0.5
        elif scope == "msg":
            max_tokens, refill_sec = float(self.settings.rate_limit_max_tokens), float(self.settings.rate_limit_refill_seconds)
        else:
            max_tokens, refill_sec = 15.0, 0.15

        tokens, last_ts = self._rate_buckets.get(key, (max_tokens, now))
        elapsed = max(0.0, now - last_ts)
        tokens = min(max_tokens, tokens + elapsed / refill_sec)
        if tokens >= 1.0:
            tokens -= 1.0
            self._rate_buckets[key] = (tokens, now)
            return True
        self._rate_buckets[key] = (tokens, now)
        return False

    async def check_ip_rate_limit(self, client_ip: str, scope: str = "lobby", max_rpm: int = 20) -> bool:
        key = f"rl_ip:{scope}:{client_ip}"
        now = time.monotonic()
        refill_sec = 60.0 / max(1, max_rpm)
        tokens, last_ts = self._rate_buckets.get(key, (float(max_rpm), now))
        elapsed = max(0.0, now - last_ts)
        tokens = min(float(max_rpm), tokens + elapsed / refill_sec)
        if tokens >= 1.0:
            tokens -= 1.0
            self._rate_buckets[key] = (tokens, now)
            return True
        self._rate_buckets[key] = (tokens, now)
        return False

    async def mark_message_idempotent(self, match_id: str, message_id: str) -> bool:
        key = f"{match_id}:{message_id}"
        now = time.monotonic()
        if key in self._seen_messages:
            return False
        self._seen_messages[key] = now
        if len(self._seen_messages) > 5000:
            cutoff = now - 3600
            self._seen_messages = {k: v for k, v in self._seen_messages.items() if v > cutoff}
        return True

    # --- Distributed Deadline Coordination ---

    async def register_match_deadline(self, match_id: str, end_timestamp: float) -> None:
        self._deadlines[match_id] = end_timestamp

    async def get_due_matches(self, now_ts: float) -> List[str]:
        return [mid for mid, ts in list(self._deadlines.items()) if ts <= now_ts]

    async def clear_match_deadline(self, match_id: str) -> None:
        self._deadlines.pop(match_id, None)

    async def acquire_finalise_lease(self, match_id: str) -> bool:
        return True

    # --- Match state ---

    async def save_match(self, match: MatchState) -> None:
        self._matches[match.match_id] = match.model_copy(deep=True)
        self._room_codes[match.room_code.upper()] = match.match_id

    async def get_match(self, match_id: str) -> Optional[MatchState]:
        m = self._matches.get(match_id)
        return m.model_copy(deep=True) if m else None

    async def get_match_by_room_code(self, room_code: str) -> Optional[MatchState]:
        mid = self._room_codes.get(room_code.upper())
        if not mid:
            return None
        return await self.get_match(mid)

    async def list_active_matches(self) -> List[MatchState]:
        return [
            m.model_copy(deep=True)
            for m in self._matches.values()
            if m.phase.value in ("active", "prologue", "drafting", "lobby")
        ]

    # --- NPC Candidate State (strictly isolated per candidate) ---

    async def get_npc_state(
        self, match_id: str, npc_id: NpcId, candidate_id: str
    ) -> NPCCandidateState:
        key = (match_id, npc_id.value, candidate_id)
        if key not in self._npc_states:
            self._npc_states[key] = NPCCandidateState(
                match_id=match_id, npc_id=npc_id, candidate_id=candidate_id
            )
        return self._npc_states[key].model_copy(deep=True)

    async def update_npc_state_atomic(
        self,
        match_id: str,
        npc_id: NpcId,
        candidate_id: str,
        mutator: Callable[[NPCCandidateState], NPCCandidateState],
    ) -> NPCCandidateState:
        key = (match_id, npc_id.value, candidate_id)
        async with self._npc_locks[key]:
            current = await self.get_npc_state(match_id, npc_id, candidate_id)
            updated = mutator(current)
            updated.version = current.version + 1
            self._npc_states[key] = updated.model_copy(deep=True)
            return updated

    # --- Partitioned Stream per (match_id, npc_id) ---

    async def enqueue_npc_event(
        self,
        match_id: str,
        npc_id: NpcId,
        event: Dict[str, Any],
        worker_handler: Callable[[Dict[str, Any]], Any],
    ) -> None:
        key = (match_id, npc_id.value)
        if key not in self._stream_queues:
            self._stream_queues[key] = asyncio.Queue()

            async def _runner(q: asyncio.Queue[Dict[str, Any]]) -> None:
                while True:
                    item = await q.get()
                    try:
                        await worker_handler(item)
                    except Exception:
                        logger.exception("NPC stream worker failed for %s", key)
                    finally:
                        q.task_done()

            self._stream_workers[key] = asyncio.create_task(_runner(self._stream_queues[key]))
        await self._stream_queues[key].put(event)

    # --- Pub/Sub & Replay ---

    async def publish_player_event(
        self, match_id: str, player_id: str, envelope: WSEventEnvelope
    ) -> None:
        channel = f"{match_id}:{player_id}"
        history = self._event_history[channel]
        history.append(envelope)
        if len(history) > 500:
            del history[: len(history) - 500]
        for q in list(self._subscribers.get(channel, [])):
            await q.put(envelope)

    async def get_missed_events(
        self, match_id: str, player_id: str, last_event_id: Optional[str]
    ) -> List[WSEventEnvelope]:
        channel = f"{match_id}:{player_id}"
        history = self._event_history.get(channel, [])
        if not last_event_id:
            return []
        for idx, ev in enumerate(history):
            if ev.event_id == last_event_id:
                return history[idx + 1 :]
        return history[-20:]

    async def subscribe_player_events(
        self, match_id: str, player_id: str
    ) -> AsyncIterator[WSEventEnvelope]:
        channel = f"{match_id}:{player_id}"
        q: asyncio.Queue[WSEventEnvelope] = asyncio.Queue()
        self._subscribers[channel].append(q)
        try:
            while True:
                ev = await q.get()
                yield ev
        finally:
            if q in self._subscribers[channel]:
                self._subscribers[channel].remove(q)

    # --- Memory Facts & Vector Search (Strict Metadata Filtering) ---

    async def add_memory_fact(self, fact: MemoryFact) -> None:
        if fact.embedding is None:
            fact.embedding = simple_text_embedding(fact.content)
        self._memory_facts.append(fact.model_copy(deep=True))

    async def query_memory_facts(
        self,
        match_id: str,
        npc_id: NpcId,
        candidate_id: str,
        query_text: str,
        top_k: int = 5,
        query_embedding: Optional[List[float]] = None,
    ) -> List[MemoryFact]:
        q_emb = query_embedding if query_embedding is not None else simple_text_embedding(query_text)
        candidates: List[Tuple[float, MemoryFact]] = []
        for fact in self._memory_facts:
            if fact.match_id != match_id or fact.npc_id != npc_id.value:
                continue
            if fact.visibility == FactVisibility.PRIVATE and fact.source_player_id != candidate_id:
                continue
            if fact.visibility == FactVisibility.PUBLIC_RUMOUR and fact.source_player_id != candidate_id:
                continue
            sim = _cosine_similarity(q_emb, fact.embedding or [])
            candidates.append((sim, fact))
        candidates.sort(key=lambda x: x[0], reverse=True)
        return [f for _, f in candidates[:top_k]]

    # --- Rumours & Security Logs ---

    async def add_rumour(self, rumour: RumourEvent) -> None:
        self._rumours.append(rumour.model_copy(deep=True))

    async def get_rumours_for_npc(
        self, match_id: str, target_npc: NpcId, candidate_id: str
    ) -> List[RumourEvent]:
        return [
            r.model_copy(deep=True)
            for r in self._rumours
            if r.match_id == match_id
            and r.target_npc == target_npc
            and r.candidate_id == candidate_id
        ]

    async def log_security_event(
        self, match_id: str, player_id: str, npc_id: str, category: str, reason: str, excerpt: str
    ) -> None:
        self._security_logs.append(
            {
                "id": str(uuid.uuid4()),
                "match_id": match_id,
                "player_id": player_id,
                "npc_id": npc_id,
                "category": category,
                "reason": reason,
                "excerpt": excerpt[:300],
                "ts": time.time(),
            }
        )

    async def get_security_logs(self, match_id: str) -> List[Dict[str, Any]]:
        return [x for x in self._security_logs if x["match_id"] == match_id]

    # --- Ephemeral Fernet-Encrypted Player Groq API Key Vault (never persisted to Postgres) ---

    async def set_player_groq_key(self, match_id: str, player_id: str, api_key: str) -> None:
        cleaned = api_key.strip()
        if not cleaned:
            return
        self._player_groq_keys[(match_id, player_id)] = cleaned

    async def get_player_groq_key(self, match_id: str, player_id: str) -> Optional[str]:
        return self._player_groq_keys.get((match_id, player_id))

    async def has_player_groq_key(self, match_id: str, player_id: str) -> bool:
        return (match_id, player_id) in self._player_groq_keys

    async def delete_match_groq_keys(self, match_id: str) -> None:
        to_del = [k for k in self._player_groq_keys if k[0] == match_id]
        for k in to_del:
            del self._player_groq_keys[k]

    async def cleanup_match_data(self, match_id: str) -> None:
        """Purge all ephemeral match data (memories, rumours, NPC states, chats) after game end."""
        await self.delete_match_groq_keys(match_id)
        match = self._matches.pop(match_id, None)
        if match:
            self._room_codes.pop(match.room_code.upper(), None)
        self._deadlines.pop(match_id, None)
        self._match_locks.pop(match_id, None)

        for k in [k for k in self._npc_states if k[0] == match_id]:
            del self._npc_states[k]
        for k in [k for k in self._npc_locks if k[0] == match_id]:
            del self._npc_locks[k]
        for k in [k for k in self._stream_workers if k[0] == match_id]:
            task = self._stream_workers.pop(k)
            task.cancel()
        for k in [k for k in self._stream_queues if k[0] == match_id]:
            del self._stream_queues[k]
        for ch in [c for c in self._event_history if c.startswith(f"{match_id}:")]:
            del self._event_history[ch]

        self._memory_facts = [f for f in self._memory_facts if f.match_id != match_id]
        self._rumours = [r for r in self._rumours if r.match_id != match_id]
        self._security_logs = [s for s in self._security_logs if s["match_id"] != match_id]


class RedisPostgresStore(InMemoryStore):
    """Production store backed by Redis (Streams, Pub/Sub, Lua RL, ZSET, Locks) + PostgreSQL/pgvector."""

    def __init__(self, settings: Settings) -> None:
        super().__init__(settings)
        self._redis = None
        self._rate_script = None
        self._pg_engine = None
        self._pg_session_factory = None
        self._redis_stream_tasks: Dict[Tuple[str, str], asyncio.Task[Any]] = {}
        self._bg_tasks: set[asyncio.Task[Any]] = set()

    def _spawn_bg(self, coro: Any) -> None:
        task = asyncio.create_task(coro)
        self._bg_tasks.add(task)
        task.add_done_callback(self._bg_tasks.discard)

    async def init(self) -> None:
        try:
            import importlib

            aioredis = importlib.import_module("redis.asyncio")

            self._redis = aioredis.from_url(self.settings.redis_url, decode_responses=True)
            await self._redis.ping()
            self._rate_script = self._redis.register_script(_RATE_LIMIT_LUA)
            logger.info("Connected to Redis")
        except Exception as exc:
            logger.warning("Redis unavailable (%s); falling back to in-memory", exc)
            self._redis = None

        try:
            from sqlalchemy import text
            from sqlalchemy.ext.asyncio import async_sessionmaker, create_async_engine
            from app.storage.db_models import Base

            self._pg_engine = create_async_engine(self.settings.database_url, pool_pre_ping=True)
            self._pg_session_factory = async_sessionmaker(self._pg_engine, expire_on_commit=False)
            async with self._pg_engine.begin() as conn:
                await conn.execute(text("CREATE EXTENSION IF NOT EXISTS vector"))
                await conn.run_sync(Base.metadata.create_all)
            logger.info("Connected to PostgreSQL + pgvector")
        except Exception as exc:
            logger.warning("PostgreSQL unavailable (%s); falling back to in-memory", exc)
            self._pg_engine = None
            self._pg_session_factory = None

    async def close(self) -> None:
        await super().close()
        if self._bg_tasks:
            await asyncio.gather(*list(self._bg_tasks), return_exceptions=True)
        for t in self._redis_stream_tasks.values():
            t.cancel()
        self._redis_stream_tasks.clear()
        if self._redis is not None:
            await self._redis.aclose()
        if self._pg_engine is not None:
            await self._pg_engine.dispose()

    async def health_check(self) -> Dict[str, Any]:
        redis_ok = False
        pg_ok = False
        if self._redis is not None:
            try:
                redis_ok = bool(await self._redis.ping())
            except Exception as exc:
                logger.warning("Redis health check failed: %s", exc)
        if self._pg_engine is not None:
            try:
                from sqlalchemy import text

                async with self._pg_engine.connect() as conn:
                    await conn.execute(text("SELECT 1"))
                pg_ok = True
            except Exception as exc:
                logger.warning("PostgreSQL health check failed: %s", exc)
        return {"mode": "redis_postgres", "redis": redis_ok, "postgres": pg_ok}

    @asynccontextmanager
    async def match_lock(self, match_id: str) -> AsyncIterator[None]:
        async with self._match_locks[match_id]:
            if self._redis is None:
                yield
                return
            lock_key = f"lock:match:{match_id}"
            token = uuid.uuid4().hex
            acquired = False
            for _ in range(40):
                if await self._redis.set(lock_key, token, px=5000, nx=True):
                    acquired = True
                    break
                await asyncio.sleep(0.05)
            try:
                yield
            finally:
                if acquired:
                    try:
                        cur = await self._redis.get(lock_key)
                        if cur == token:
                            await self._redis.delete(lock_key)
                    except Exception as exc:
                        logger.warning("Failed releasing match lock %s: %s", match_id, exc)

    async def check_rate_limit(self, match_id: str, player_id: str, scope: str = "msg") -> bool:
        if self._redis is None or self._rate_script is None:
            return await super().check_rate_limit(match_id, player_id, scope)
        key = f"rl:{scope}:{match_id}:{player_id}"
        if scope == "byok_msg":
            max_tokens, refill = 10, 0.5
        elif scope == "msg":
            max_tokens, refill = self.settings.rate_limit_max_tokens, self.settings.rate_limit_refill_seconds
        else:
            max_tokens, refill = 15, 0.15
        res = await self._rate_script(keys=[key], args=[max_tokens, refill, time.time()])
        return int(res[0]) == 1

    async def check_ip_rate_limit(self, client_ip: str, scope: str = "lobby", max_rpm: int = 20) -> bool:
        if self._redis is None or self._rate_script is None:
            return await super().check_ip_rate_limit(client_ip, scope, max_rpm)
        key = f"rl_ip:{scope}:{client_ip}"
        refill = 60.0 / max(1, max_rpm)
        res = await self._rate_script(keys=[key], args=[max_rpm, refill, time.time()])
        return int(res[0]) == 1

    async def mark_message_idempotent(self, match_id: str, message_id: str) -> bool:
        if self._redis is None:
            return await super().mark_message_idempotent(match_id, message_id)
        key = f"idem:{match_id}:{message_id}"
        was_set = await self._redis.set(key, "1", ex=3600, nx=True)
        return bool(was_set)

    async def register_match_deadline(self, match_id: str, end_timestamp: float) -> None:
        await super().register_match_deadline(match_id, end_timestamp)
        if self._redis is not None:
            await self._redis.zadd("match_deadlines", {match_id: end_timestamp})

    async def get_due_matches(self, now_ts: float) -> List[str]:
        if self._redis is not None:
            return await self._redis.zrangebyscore("match_deadlines", min="-inf", max=now_ts)
        return await super().get_due_matches(now_ts)

    async def clear_match_deadline(self, match_id: str) -> None:
        await super().clear_match_deadline(match_id)
        if self._redis is not None:
            await self._redis.zrem("match_deadlines", match_id)

    async def acquire_finalise_lease(self, match_id: str) -> bool:
        if self._redis is None:
            return True
        return bool(await self._redis.set(f"lease:finalise:{match_id}", "1", ex=30, nx=True))

    async def save_match(self, match: MatchState) -> None:
        await super().save_match(match)
        if self._redis is not None:
            async def _save_redis() -> None:
                try:
                    async with self._redis.pipeline(transaction=False) as pipe:
                        pipe.set(f"match:{match.match_id}", match.model_dump_json(), ex=7200)
                        pipe.set(f"room:{match.room_code.upper()}", match.match_id, ex=7200)
                        await pipe.execute()
                except Exception as exc:
                    logger.warning("Background Redis save_match failed: %s", exc)

            if match.finalised:
                await _save_redis()
            else:
                self._spawn_bg(_save_redis())
        if self._pg_session_factory is not None:
            if match.finalised:
                await self._persist_match_pg(match)
            else:
                self._spawn_bg(self._persist_match_pg(match))

    async def _persist_match_pg(self, match: MatchState) -> None:
        if self._pg_session_factory is None:
            return
        try:
            from sqlalchemy.dialects.postgresql import insert as pg_insert
            from app.storage.db_models import MatchRecord

            async with self._pg_session_factory() as session:
                stmt = (
                    pg_insert(MatchRecord)
                    .values(
                        match_id=match.match_id,
                        room_code=match.room_code.upper(),
                        phase=match.phase.value,
                        start_timestamp=match.start_timestamp,
                        end_timestamp=match.end_timestamp,
                        duration_seconds=match.duration_seconds,
                        state_json=match.model_dump(),
                        voting_result_json=match.voting_result.model_dump() if match.voting_result else None,
                        finalised=match.finalised,
                    )
                    .on_conflict_do_update(
                        index_elements=["match_id"],
                        set_={
                            "phase": match.phase.value,
                            "start_timestamp": match.start_timestamp,
                            "end_timestamp": match.end_timestamp,
                            "state_json": match.model_dump(),
                            "voting_result_json": match.voting_result.model_dump() if match.voting_result else None,
                            "finalised": match.finalised,
                        },
                    )
                )
                await session.execute(stmt)
                await session.commit()
        except Exception as exc:
            logger.warning("Background PG save_match failed: %s", exc)

    async def get_match(self, match_id: str) -> Optional[MatchState]:
        local = await super().get_match(match_id)
        if local is not None:
            return local
        if self._redis is not None:
            raw = await self._redis.get(f"match:{match_id}")
            if raw:
                st = MatchState.model_validate_json(raw)
                await super().save_match(st)
                return st
        if self._pg_session_factory is not None:
            from sqlalchemy import select
            from app.storage.db_models import MatchRecord

            async with self._pg_session_factory() as session:
                row = (
                    await session.execute(select(MatchRecord).where(MatchRecord.match_id == match_id))
                ).scalar_one_or_none()
                if row and row.state_json:
                    st = MatchState.model_validate(row.state_json)
                    await super().save_match(st)
                    return st
        return None

    async def set_player_groq_key(self, match_id: str, player_id: str, api_key: str) -> None:
        await super().set_player_groq_key(match_id, player_id, api_key)
        cleaned = api_key.strip()
        if self._redis is not None and cleaned:
            token = self._fernet.encrypt(cleaned.encode("utf-8")).decode("ascii")
            self._spawn_bg(self._redis.set(f"byok:{match_id}:{player_id}", token, ex=7200))

    async def get_player_groq_key(self, match_id: str, player_id: str) -> Optional[str]:
        local = await super().get_player_groq_key(match_id, player_id)
        if local:
            return local
        if self._redis is not None:
            raw = await self._redis.get(f"byok:{match_id}:{player_id}")
            if raw:
                try:
                    val = self._fernet.decrypt(raw.encode("ascii")).decode("utf-8")
                    await super().set_player_groq_key(match_id, player_id, val)
                    return val
                except Exception as exc:
                    logger.warning("Failed decrypting BYOK key for %s/%s: %s", match_id, player_id, exc)
                    return None
        return None

    async def has_player_groq_key(self, match_id: str, player_id: str) -> bool:
        if await super().has_player_groq_key(match_id, player_id):
            return True
        if self._redis is not None:
            if await self._redis.exists(f"byok:{match_id}:{player_id}"):
                return True
        return False

    async def delete_match_groq_keys(self, match_id: str) -> None:
        await super().delete_match_groq_keys(match_id)
        if self._redis is not None:
            keys = await self._redis.keys(f"byok:{match_id}:*")
            if keys:
                await self._redis.delete(*keys)

    async def cleanup_match_data(self, match_id: str) -> None:
        match = await self.get_match(match_id)
        await super().cleanup_match_data(match_id)

        if self._redis is not None:
            try:
                patterns = [
                    f"match:{match_id}",
                    f"npc:{match_id}:*",
                    f"stream:match:{match_id}:*",
                    f"replay:{match_id}:*",
                    f"byok:{match_id}:*",
                ]
                if match:
                    patterns.append(f"room:{match.room_code.upper()}")
                for pat in patterns:
                    if "*" in pat:
                        found = await self._redis.keys(pat)
                        if found:
                            await self._redis.delete(*found)
                    else:
                        await self._redis.delete(pat)
            except Exception as exc:
                logger.warning("Redis cleanup_match_data failed for %s: %s", match_id, exc)

        if self._pg_session_factory is not None:
            try:
                from sqlalchemy import delete
                from app.storage.db_models import (
                    MatchRecord,
                    MemoryFactRecord,
                    NPCCandidateStateRecord,
                    SecurityAuditRecord,
                )

                async with self._pg_session_factory() as session:
                    await session.execute(
                        delete(MemoryFactRecord).where(MemoryFactRecord.match_id == match_id)
                    )
                    await session.execute(
                        delete(NPCCandidateStateRecord).where(
                            NPCCandidateStateRecord.match_id == match_id
                        )
                    )
                    await session.execute(
                        delete(SecurityAuditRecord).where(SecurityAuditRecord.match_id == match_id)
                    )
                    await session.execute(
                        delete(MatchRecord).where(MatchRecord.match_id == match_id)
                    )
                    await session.commit()
            except Exception as exc:
                logger.warning("Postgres cleanup_match_data failed for %s: %s", match_id, exc)

    async def get_match_by_room_code(self, room_code: str) -> Optional[MatchState]:
        code = room_code.upper()
        if self._redis is not None:
            mid = await self._redis.get(f"room:{code}")
            if mid:
                return await self.get_match(mid)
        if self._pg_session_factory is not None:
            from sqlalchemy import select
            from app.storage.db_models import MatchRecord

            async with self._pg_session_factory() as session:
                row = (
                    await session.execute(select(MatchRecord).where(MatchRecord.room_code == code))
                ).scalar_one_or_none()
                if row and row.state_json:
                    return MatchState.model_validate(row.state_json)
        return await super().get_match_by_room_code(code)

    async def list_active_matches(self) -> List[MatchState]:
        if self._pg_session_factory is not None:
            try:
                from sqlalchemy import select
                from app.storage.db_models import MatchRecord

                async with self._pg_session_factory() as session:
                    rows = (
                        await session.execute(
                            select(MatchRecord).where(
                                MatchRecord.phase.in_(["active", "prologue", "drafting", "lobby"])
                            )
                        )
                    ).scalars().all()
                    return [MatchState.model_validate(r.state_json) for r in rows if r.state_json]
            except Exception as exc:
                logger.warning("list_active_matches PG query failed: %s", exc)
        return await super().list_active_matches()

    async def get_npc_state(
        self, match_id: str, npc_id: NpcId, candidate_id: str
    ) -> NPCCandidateState:
        key = (match_id, npc_id.value, candidate_id)
        if key in self._npc_states:
            return self._npc_states[key].model_copy(deep=True)
        rkey = f"npc:{match_id}:{npc_id.value}:{candidate_id}"
        if self._redis is not None:
            raw = await self._redis.get(rkey)
            if raw:
                st = NPCCandidateState.model_validate_json(raw)
                self._npc_states[key] = st.model_copy(deep=True)
                return st
        if self._pg_session_factory is not None:
            from sqlalchemy import select
            from app.storage.db_models import NPCCandidateStateRecord

            async with self._pg_session_factory() as session:
                row = (
                    await session.execute(
                        select(NPCCandidateStateRecord).where(
                            NPCCandidateStateRecord.match_id == match_id,
                            NPCCandidateStateRecord.npc_id == npc_id.value,
                            NPCCandidateStateRecord.candidate_id == candidate_id,
                        )
                    )
                ).scalar_one_or_none()
                if row and row.state_json:
                    st = NPCCandidateState.model_validate(row.state_json)
                    self._npc_states[key] = st.model_copy(deep=True)
                    if self._redis is not None:
                        self._spawn_bg(self._redis.set(rkey, st.model_dump_json(), ex=7200))
                    return st
        return await super().get_npc_state(match_id, npc_id, candidate_id)

    async def update_npc_state_atomic(
        self,
        match_id: str,
        npc_id: NpcId,
        candidate_id: str,
        mutator: Callable[[NPCCandidateState], NPCCandidateState],
    ) -> NPCCandidateState:
        key = (match_id, npc_id.value, candidate_id)
        rkey = f"npc:{match_id}:{npc_id.value}:{candidate_id}"
        async with self._npc_locks[key]:
            current = await self.get_npc_state(match_id, npc_id, candidate_id)
            updated = mutator(current)
            updated.version = current.version + 1
            self._npc_states[key] = updated.model_copy(deep=True)
            if self._redis is not None:
                self._spawn_bg(self._redis.set(rkey, updated.model_dump_json(), ex=7200))
            if self._pg_session_factory is not None:
                self._spawn_bg(
                    self._persist_npc_state_pg(match_id, npc_id, candidate_id, updated)
                )
            return updated

    async def _persist_npc_state_pg(
        self, match_id: str, npc_id: NpcId, candidate_id: str, updated: NPCCandidateState
    ) -> None:
        if self._pg_session_factory is None:
            return
        try:
            from sqlalchemy.dialects.postgresql import insert as pg_insert
            from app.storage.db_models import NPCCandidateStateRecord

            async with self._pg_session_factory() as session:
                stmt = (
                    pg_insert(NPCCandidateStateRecord)
                    .values(
                        match_id=match_id,
                        npc_id=npc_id.value,
                        candidate_id=candidate_id,
                        version=updated.version,
                        state_json=updated.model_dump(),
                    )
                    .on_conflict_do_update(
                        index_elements=["match_id", "npc_id", "candidate_id"],
                        set_={
                            "version": updated.version,
                            "state_json": updated.model_dump(),
                        },
                    )
                )
                await session.execute(stmt)
                await session.commit()
        except Exception as exc:
            logger.warning("Background PG npc_state save failed: %s", exc)

    async def enqueue_npc_event(
        self,
        match_id: str,
        npc_id: NpcId,
        event: Dict[str, Any],
        worker_handler: Callable[[Dict[str, Any]], Any],
    ) -> None:
        # Log event to durable Redis Stream asynchronously so it never blocks dispatch
        if self._redis is not None:
            stream_key = f"stream:match:{match_id}:npc:{npc_id.value}"
            self._spawn_bg(self._redis.xadd(stream_key, {"payload": json.dumps(event)}, maxlen=500))
        await super().enqueue_npc_event(match_id, npc_id, event, worker_handler)

    async def publish_player_event(
        self, match_id: str, player_id: str, envelope: WSEventEnvelope
    ) -> None:
        await super().publish_player_event(match_id, player_id, envelope)
        # Ephemeral streaming tokens & walk coords go straight to local WS (0 Redis RTT!)
        if envelope.type in ("npc_token", "rival_presence"):
            return
        if self._redis is not None:
            channel = f"pubsub:{match_id}:{player_id}"
            replay_key = f"replay:{match_id}:{player_id}"
            raw = envelope.model_dump_json()

            async def _pub_redis() -> None:
                try:
                    async with self._redis.pipeline(transaction=False) as pipe:
                        pipe.rpush(replay_key, raw)
                        pipe.ltrim(replay_key, -500, -1)
                        pipe.expire(replay_key, 7200)
                        pipe.publish(channel, raw)
                        await pipe.execute()
                except Exception as exc:
                    logger.warning("Background Redis publish_player_event failed: %s", exc)

            self._spawn_bg(_pub_redis())

    async def get_missed_events(
        self, match_id: str, player_id: str, last_event_id: Optional[str]
    ) -> List[WSEventEnvelope]:
        if self._redis is not None and last_event_id:
            replay_key = f"replay:{match_id}:{player_id}"
            raw_list = await self._redis.lrange(replay_key, 0, -1)
            events = [WSEventEnvelope.model_validate_json(x) for x in raw_list]
            for idx, ev in enumerate(events):
                if ev.event_id == last_event_id:
                    return events[idx + 1 :]
            return events[-20:]
        return await super().get_missed_events(match_id, player_id, last_event_id)

    async def add_memory_fact(self, fact: MemoryFact) -> None:
        await super().add_memory_fact(fact)
        if self._pg_session_factory is not None:
            self._spawn_bg(self._persist_memory_fact_pg(fact))

    async def _persist_memory_fact_pg(self, fact: MemoryFact) -> None:
        if self._pg_session_factory is None:
            return
        try:
            from app.storage.db_models import MemoryFactRecord

            async with self._pg_session_factory() as session:
                rec = MemoryFactRecord(
                    fact_id=fact.fact_id,
                    match_id=fact.match_id,
                    npc_id=fact.npc_id,
                    source_player_id=fact.source_player_id,
                    visibility=fact.visibility.value,
                    fact_type=fact.fact_type.value,
                    content=fact.content,
                    source_event_id=fact.source_event_id,
                    embedding=fact.embedding,
                )
                session.add(rec)
                await session.commit()
        except Exception as exc:
            logger.warning("Background PG add_memory_fact failed: %s", exc)

    async def query_memory_facts(
        self,
        match_id: str,
        npc_id: NpcId,
        candidate_id: str,
        query_text: str,
        top_k: int = 5,
        query_embedding: Optional[List[float]] = None,
    ) -> List[MemoryFact]:
        # Hot-path: check in-memory facts first (0.05ms) and only query remote PG after a restart
        local_hits = await super().query_memory_facts(
            match_id, npc_id, candidate_id, query_text, top_k, query_embedding=query_embedding
        )
        if local_hits:
            return local_hits
        if self._pg_session_factory is not None:
            try:
                from sqlalchemy import or_, select
                from app.storage.db_models import MemoryFactRecord

                q_emb = query_embedding if query_embedding is not None else simple_text_embedding(query_text)
                async with self._pg_session_factory() as session:
                    stmt = (
                        select(MemoryFactRecord)
                        .where(
                            MemoryFactRecord.match_id == match_id,
                            MemoryFactRecord.npc_id == npc_id.value,
                            or_(
                                MemoryFactRecord.source_player_id == candidate_id,
                                MemoryFactRecord.visibility == FactVisibility.PUBLIC_HISTORICAL_FACT.value,
                            ),
                        )
                        .order_by(MemoryFactRecord.embedding.cosine_distance(q_emb))
                        .limit(top_k)
                    )
                    rows = (await session.execute(stmt)).scalars().all()
                    return [
                        MemoryFact(
                            fact_id=r.fact_id,
                            match_id=r.match_id,
                            npc_id=r.npc_id,
                            source_player_id=r.source_player_id,
                            visibility=FactVisibility(r.visibility),
                            fact_type=FactType(r.fact_type),
                            content=r.content,
                            source_event_id=r.source_event_id,
                        )
                        for r in rows
                    ]
            except Exception as exc:
                logger.warning("pgvector query_memory_facts failed: %s", exc)
        return await super().query_memory_facts(
            match_id, npc_id, candidate_id, query_text, top_k, query_embedding=query_embedding
        )

    async def log_security_event(
        self, match_id: str, player_id: str, npc_id: str, category: str, reason: str, excerpt: str
    ) -> None:
        await super().log_security_event(match_id, player_id, npc_id, category, reason, excerpt)
        if self._pg_session_factory is not None:
            from app.storage.db_models import SecurityAuditRecord

            async with self._pg_session_factory() as session:
                session.add(
                    SecurityAuditRecord(
                        match_id=match_id,
                        player_id=player_id,
                        npc_id=npc_id,
                        category=category,
                        reason=reason,
                        raw_input_excerpt=excerpt[:300],
                    )
                )
                await session.commit()


def create_store(settings: Settings) -> InMemoryStore:
    if settings.use_inmemory_store:
        return InMemoryStore(settings)
    return RedisPostgresStore(settings)
