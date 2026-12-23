from fastapi import APIRouter, Request

from core.config import Settings
from schemas.health import HealthResponse

router = APIRouter(tags=["health"])


@router.get("/health", response_model=HealthResponse)
def health_check(request: Request) -> HealthResponse:
    """Unversioned health endpoint used for uptime checks and cold-start warm-up."""
    settings: Settings = request.app.state.settings
    return HealthResponse(
        status="ok",
        service=settings.service_name,
        env=settings.env,
    )
