"""FastAPI application entrypoint for The Last Crown."""

from __future__ import annotations

import uuid
from contextlib import asynccontextmanager
from fastapi import FastAPI, Request, Response
from fastapi.middleware.cors import CORSMiddleware
from prometheus_client import CONTENT_TYPE_LATEST, generate_latest

from app.api.routes import router
from app.config import get_settings
from app.engine.match_coordinator import MatchCoordinator
from app.llm.adapter import LLMAdapter
from app.logging_config import request_id_ctx, setup_logging
from app.storage.store import create_store


@asynccontextmanager
async def lifespan(app: FastAPI):
    settings = get_settings()
    setup_logging(settings.debug_mode)

    if settings.app_env.lower() == "production":
        if "dev-secret" in settings.jwt_secret or len(settings.jwt_secret) < 32:
            raise RuntimeError("Production requires a strong JWT_SECRET (>= 32 characters)")

    store = create_store(settings)
    await store.init()
    llm = LLMAdapter(settings)
    coordinator = MatchCoordinator(store, llm, settings)
    coordinator.start_watcher()

    app.state.settings = settings
    app.state.store = store
    app.state.llm = llm
    app.state.coordinator = coordinator
    try:
        yield
    finally:
        await coordinator.stop_watcher()
        await llm.close()
        await store.close()


def create_app() -> FastAPI:
    settings = get_settings()
    app = FastAPI(
        title="The Last Crown API",
        version="1.0.0",
        lifespan=lifespan,
    )
    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origin_list,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    @app.middleware("http")
    async def add_request_id(request: Request, call_next):
        rid = request.headers.get("X-Request-ID") or uuid.uuid4().hex[:12]
        token = request_id_ctx.set(rid)
        try:
            response = await call_next(request)
            response.headers["X-Request-ID"] = rid
            return response
        finally:
            request_id_ctx.reset(token)

    app.include_router(router)

    @app.get("/health")
    async def health(request: Request) -> dict[str, object]:
        store_health = await request.app.state.store.health_check()
        return {"status": "ok", "service": "the-last-crown", "build": "2026-12-26-fast", **store_health}

    @app.get("/metrics")
    async def metrics(request: Request) -> Response:
        if settings.metrics_token or settings.app_env.lower() == "production":
            auth_hdr = request.headers.get("Authorization", "")
            tok = auth_hdr[7:].strip() if auth_hdr.startswith("Bearer ") else request.headers.get("X-Metrics-Token", "")
            if not settings.metrics_token or tok != settings.metrics_token:
                return Response(status_code=403, content="Forbidden")
        return Response(content=generate_latest(), media_type=CONTENT_TYPE_LATEST)

    return app


app = create_app()
