"""Prometheus metrics for The Last Crown."""

from prometheus_client import Counter, Gauge, Histogram

ACTIVE_MATCHES = Gauge(
    "last_crown_active_matches",
    "Number of currently active matches",
)

WS_CONNECTIONS = Gauge(
    "last_crown_ws_connections",
    "Number of active WebSocket connections",
)

PLAYER_MESSAGES_TOTAL = Counter(
    "last_crown_player_messages_total",
    "Total player messages received",
    ["npc_id", "status"],
)

RATE_LIMIT_HITS_TOTAL = Counter(
    "last_crown_rate_limit_hits_total",
    "Total rate-limit rejections",
)

GUARDRAIL_TRIGGERS_TOTAL = Counter(
    "last_crown_guardrail_triggers_total",
    "Total security guardrail triggers",
    ["category"],
)

LLM_REQUESTS_TOTAL = Counter(
    "last_crown_llm_requests_total",
    "Total LLM inference calls",
    ["provider", "task", "status"],
)

LLM_LATENCY_SECONDS = Histogram(
    "last_crown_llm_latency_seconds",
    "LLM inference latency in seconds",
    ["provider", "task"],
)

LLM_TOKENS_TOTAL = Counter(
    "last_crown_llm_tokens_total",
    "Total LLM tokens consumed",
    ["provider", "kind"],
)
