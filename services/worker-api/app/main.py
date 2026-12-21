"""FastAPI application factory, middleware stack, lifespan reaper, and routers.

Purpose:
    Assemble the worker HTTP surface: RequestID context binding, Tauri CORS,
    route auth, sanitized error handler, and startup stale-job reaper.

Boundaries:
    Exposes `create_app(settings)` for tests and `app` for ASGI (Python async
    web server interface) runners (`uvicorn app.main:app`).
"""

from __future__ import annotations

import uuid
from collections.abc import AsyncIterator, Awaitable, Callable
from contextlib import asynccontextmanager

import structlog
from fastapi import FastAPI, Request, Response
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.config import Settings, get_settings
from app.jobs.runner import JobRunner
from app.jobs.store import create_job_store
from app.logging_setup import configure_logging, init_sentry
from app.routers.health import router as health_router
from app.routers.jobs import router as jobs_router
from app.routers.pyqs import router as pyqs_router
from app.routers.videos import router as videos_router

logger = structlog.get_logger(__name__)


def create_app(settings: Settings | None = None) -> FastAPI:
    """Create and configure a FastAPI worker application instance."""
    active_settings = settings or get_settings()
    configure_logging(active_settings.log_level)
    init_sentry(active_settings)

    @asynccontextmanager
    async def lifespan(application: FastAPI) -> AsyncIterator[None]:
        # Reap crashed jobs on boot so workers never leave stale rows stuck mid-run.
        store = create_job_store(active_settings)
        if store is not None:
            runner = JobRunner(active_settings, store)
            application.state.job_runner = runner
            reaped = await runner.reap_stale_jobs()
            if reaped:
                logger.warning("reaped_stale_jobs", count=reaped)
        yield

    application = FastAPI(title="GATE XP Farmer Worker API", version="0.1.0", lifespan=lifespan)
    application.state.settings = active_settings

    _configure_cors(application, active_settings.cors_origins)
    _register_request_middleware(application)
    _register_exception_handler(application)
    application.include_router(health_router)
    application.include_router(videos_router)
    application.include_router(jobs_router)
    application.include_router(pyqs_router)
    return application


def _configure_cors(application: FastAPI, cors_origins: list[str]) -> None:
    """Enable Tauri WebView CORS without cookie credentials (Bearer JWT only)."""
    # Tauri WebViews isolate cookies, so auth uses Bearer JWTs and credentials stay off.
    application.add_middleware(
        CORSMiddleware,
        allow_origins=cors_origins,
        allow_credentials=False,
        allow_methods=["GET", "POST", "DELETE", "OPTIONS"],
        allow_headers=["Authorization", "Content-Type", "X-Request-ID"],
        expose_headers=["X-Request-ID"],
    )


def _register_request_middleware(application: FastAPI) -> None:
    """Attach per-request ID binding and sanitized HTTP access logging."""

    @application.middleware("http")
    async def request_id_middleware(
        request: Request,
        call_next: Callable[[Request], Awaitable[Response]],
    ) -> Response:
        request_id = request.headers.get("X-Request-ID") or str(uuid.uuid4())
        # Mirror onto `request.state` because `finally` clears contextvars before 500 handling.
        request.state.request_id = request_id
        structlog.contextvars.clear_contextvars()
        structlog.contextvars.bind_contextvars(request_id=request_id, method=request.method, path=request.url.path)
        try:
            response = await call_next(request)
            response.headers["X-Request-ID"] = request_id
            logger.info("http_request", status_code=response.status_code)
            return response
        finally:
            structlog.contextvars.clear_contextvars()


def _register_exception_handler(application: FastAPI) -> None:
    """Return a clean 500 JSON payload carrying `request_id` on unhandled errors."""

    @application.exception_handler(Exception)
    async def unhandled_exception_handler(request: Request, exc: Exception) -> JSONResponse:
        request_id = getattr(request.state, "request_id", None)
        logger.error("unhandled_exception", error_type=type(exc).__name__, request_id=request_id)
        headers = {"X-Request-ID": request_id} if request_id else None
        return JSONResponse(status_code=500, content={"detail": "Internal worker error", "request_id": request_id}, headers=headers)


app = create_app()
