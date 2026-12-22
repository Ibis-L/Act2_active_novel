"""Application configuration loaded from environment variables."""

from functools import lru_cache
from pathlib import Path
from typing import List
from urllib.parse import parse_qs, urlencode, urlparse, urlunparse
from pydantic import field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

_ROOT_ENV = Path(__file__).resolve().parents[2] / ".env"


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=(".env", str(_ROOT_ENV)),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    app_env: str = "development"
    debug_mode: bool = True
    use_inmemory_store: bool = True

    host: str = "0.0.0.0"
    port: int = 8000
    cors_origins: str = "http://localhost:3000,http://127.0.0.1:3000"
    jwt_secret: str = "dev-secret-last-crown-key"
    byok_encryption_key: str = ""  # Optional Fernet key; if empty, ephemeral per-process Fernet key is used
    metrics_token: str = ""  # Bearer token required for /metrics in production

    match_duration_seconds: int = 900  # 15 minutes
    rate_limit_max_tokens: int = 3
    rate_limit_refill_seconds: float = 2.0
    lobby_rate_limit_rpm: int = 20

    redis_url: str = "redis://localhost:6379/0"
    database_url: str = "postgresql+asyncpg://crown:crownpass@localhost:5432/last_crown"

    @field_validator("database_url", mode="before")
    @classmethod
    def _normalize_asyncpg_url(cls, v: str) -> str:
        """Convert standard postgresql://?sslmode=require URLs (e.g. Neon) for asyncpg."""
        if not isinstance(v, str) or not v.strip():
            return v
        url = v.strip()
        if url.startswith("postgres://"):
            url = "postgresql+asyncpg://" + url[len("postgres://") :]
        elif url.startswith("postgresql://"):
            url = "postgresql+asyncpg://" + url[len("postgresql://") :]

        parsed = urlparse(url)
        qs = parse_qs(parsed.query)
        changed = False
        if "sslmode" in qs:
            sslmode = qs.pop("sslmode")[0]
            if sslmode in ("require", "verify-ca", "verify-full") and "ssl" not in qs:
                qs["ssl"] = ["require"]
            changed = True
        if "channel_binding" in qs:
            qs.pop("channel_binding")
            changed = True
        if changed:
            new_query = urlencode(qs, doseq=True)
            url = urlunparse(parsed._replace(query=new_query))
        return url

    # LLM settings
    llm_provider: str = "fallback"  # groq | gemini | cerebras | openai | ollama | fallback
    embedding_provider: str = ""  # Optional override: gemini | openai | ollama | fallback
    llm_timeout_seconds: float = 20.0
    llm_max_retries: int = 2

    llm_model_dialogue: str = ""
    llm_model_evaluation: str = ""
    llm_model_summarisation: str = ""
    llm_model_guardrail: str = ""

    groq_api_key: str = ""
    groq_model: str = "llama-3.3-70b-versatile"
    groq_rpm: int = 25

    gemini_api_key: str = ""
    gemini_model: str = "gemini-2.0-flash"

    cerebras_api_key: str = ""
    cerebras_model: str = "llama3.1-8b"

    openai_api_key: str = ""
    openai_base_url: str = "https://api.openai.com/v1"
    openai_model: str = "gpt-4o-mini"

    ollama_url: str = "http://localhost:11434"
    ollama_model: str = "llama3.2"

    # Scoring & memory budgets
    sentiment_delta_min: int = -10
    sentiment_delta_max: int = 15
    raw_score_min: float = -10.0
    raw_score_max: float = 10.0
    hot_memory_turns: int = 8
    summarise_every_turns: int = 6
    context_token_budget: int = 1500

    @property
    def cors_origin_list(self) -> List[str]:
        return [o.strip() for o in self.cors_origins.split(",") if o.strip()]


@lru_cache
def get_settings() -> Settings:
    return Settings()
