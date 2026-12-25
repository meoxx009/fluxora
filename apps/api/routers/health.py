from fastapi import APIRouter, Request

from core.config import Settings
from core.resilience import api_latency_tracker, gemini_circuit_breaker
from schemas.health import HealthResponse, HealthTelemetryResponse

router = APIRouter(tags=["health"])


@router.get("/health", response_model=HealthResponse)
def health_check(request: Request) -> HealthResponse:
    """Unversioned health endpoint reporting status and config load flag without leaking values."""
    settings: Settings = request.app.state.settings
    return HealthResponse(
        status="ok",
        service=settings.service_name,
        env=settings.env,
        config_loaded=settings.config_loaded,
    )


@router.get("/health/telemetry", response_model=HealthTelemetryResponse)
def health_telemetry(request: Request) -> HealthTelemetryResponse:
    """Non-sensitive runtime latency (p50/p95) and upstream circuit-breaker state."""
    settings: Settings = request.app.state.settings
    snap = api_latency_tracker.snapshot()
    return HealthTelemetryResponse(
        status="ok",
        service=settings.service_name,
        env=settings.env,
        config_loaded=settings.config_loaded,
        latency_p50_ms=float(snap["p50_ms"]),
        latency_p95_ms=float(snap["p95_ms"]),
        sample_count=int(snap["sample_count"]),
        gemini_circuit_state=gemini_circuit_breaker.state,
    )
