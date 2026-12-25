from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

from fastapi import APIRouter, FastAPI
from fastapi.middleware.cors import CORSMiddleware

from core.config import Settings, get_settings, validate_startup_settings
from core.errors import register_exception_handlers
from core.http_client import close_shared_http_client
from core.resilience import RequestObservabilityMiddleware
from routers.ai import ai_router, me_router
from routers.blueprint import blueprint_router
from routers.health import router as health_router
from routers.radar import radar_router
from routers.reviews import reviews_router
from routers.suppliers import suppliers_router


def create_app(
    settings: Settings | None = None,
    *,
    enforce_config: bool | None = None,
) -> FastAPI:
    app_settings = settings or get_settings()
    should_enforce = (
        enforce_config
        if enforce_config is not None
        else app_settings.env in {"staging", "production"}
    )

    @asynccontextmanager
    async def lifespan(_app: FastAPI) -> AsyncIterator[None]:
        if should_enforce:
            validate_startup_settings(app_settings)
        yield
        close_shared_http_client()

    app = FastAPI(
        title="FLUXORA API",
        version="0.1.0",
        description="Backend API for FLUXORA (Decision Brain for Indian D2C founders).",
        docs_url="/docs" if app_settings.env != "production" else None,
        redoc_url="/redoc" if app_settings.env != "production" else None,
        lifespan=lifespan,
    )
    app.state.settings = app_settings

    app.add_middleware(RequestObservabilityMiddleware)
    app.add_middleware(
        CORSMiddleware,
        allow_origins=app_settings.cors_origins,
        allow_credentials=True,
        allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
        allow_headers=["Authorization", "Content-Type", "Accept", "X-Request-ID"],
        expose_headers=["X-Request-ID", "Retry-After", "X-Cache"],
    )

    register_exception_handlers(app)

    # Unversioned health check for warm-up and uptime probes.
    app.include_router(health_router)

    # Versioned API router (/api/v1/*); domain routers mount here in later tasks.
    api_v1_router = APIRouter(prefix=app_settings.api_v1_prefix)
    api_v1_router.include_router(me_router)
    api_v1_router.include_router(ai_router)
    api_v1_router.include_router(radar_router)
    api_v1_router.include_router(blueprint_router)
    api_v1_router.include_router(reviews_router)
    api_v1_router.include_router(suppliers_router)
    app.include_router(api_v1_router)

    return app


app = create_app()
