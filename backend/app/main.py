"""FastAPI application entrypoint for The Last Crown."""

from __future__ import annotations

from contextlib import asynccontextmanager
from fastapi import FastAPI, Response
from fastapi.middleware.cors import CORSMiddleware
from prometheus_client import CONTENT_TYPE_LATEST, generate_latest

from app.api.routes import router
from app.config import get_settings
from app.engine.match_coordinator import MatchCoordinator
from app.llm.adapter import LLMAdapter
from app.storage.store import create_store


@asynccontextmanager
async def lifespan(app: FastAPI):
    settings = get_settings()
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
    app.include_router(router)

    @app.get("/health")
    async def health() -> dict[str, str]:
        return {"status": "ok", "service": "the-last-crown"}

    @app.get("/metrics")
    async def metrics() -> Response:
        return Response(content=generate_latest(), media_type=CONTENT_TYPE_LATEST)

    return app


app = create_app()
