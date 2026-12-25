import time

from fastapi import APIRouter, Depends, HTTPException, Request, status
import httpx

from core.auth import AuthenticatedUser, get_current_user
from core.business_foundation import get_category, get_city
from core.config import Settings
from core.rate_limit import SlidingWindowRateLimiter
from schemas.ai import (
    AIAnalysisRequest,
    AIAnalysisResponse,
    AIStatusResponse,
    DeleteAccountRequest,
    DeleteAccountResponse,
    GeminiSmokeResponse,
    MeResponse,
)
from services.ai_service import generate_business_insight, get_ai_status

me_router = APIRouter(tags=["auth"])
ai_router = APIRouter(prefix="/ai", tags=["ai"])

GEMINI_API_BASE = "https://generativelanguage.googleapis.com/v1beta"
_analyze_rate_limiter = SlidingWindowRateLimiter(max_requests=12, window_seconds=60.0)


@me_router.get("/me", response_model=MeResponse)
def read_me(user: AuthenticatedUser = Depends(get_current_user)) -> MeResponse:
    """Return only the verified user's id and email."""
    return MeResponse(id=user.id, email=user.email)


def _delete_supabase_auth_user(settings: Settings, user_id: str) -> None:
    supabase_url = (settings.supabase_url or "").rstrip("/")
    service_key = (
        settings.supabase_service_role_key.get_secret_value().strip()
        if settings.supabase_service_role_key
        else ""
    )
    if not supabase_url or not service_key:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Account deletion service is not configured.",
        )

    headers = {
        "apikey": service_key,
        "Authorization": f"Bearer {service_key}",
    }
    try:
        with httpx.Client(timeout=15.0) as client:
            res = client.delete(
                f"{supabase_url}/auth/v1/admin/users/{user_id}",
                headers=headers,
            )
    except httpx.HTTPError as exc:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="Could not reach authentication service to delete account.",
        ) from exc

    if res.status_code not in {200, 204}:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=f"Account deletion failed with upstream HTTP {res.status_code}.",
        )


@me_router.delete("/me", response_model=DeleteAccountResponse)
def delete_me(
    body: DeleteAccountRequest,
    request: Request,
    user: AuthenticatedUser = Depends(get_current_user),
) -> DeleteAccountResponse:
    """Permanently delete ONLY the verified caller's auth.users row (FKs cascade user data)."""
    if body.confirmation.strip() != "DELETE":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail='Type "DELETE" exactly to confirm permanent account deletion.',
        )

    settings: Settings = request.app.state.settings
    _delete_supabase_auth_user(settings, user.id)
    return DeleteAccountResponse(deleted=True, user_id=user.id)


def _fetch_accessible_model_names(api_key: str) -> list[str]:
    try:
        with httpx.Client(timeout=10.0) as client:
            res = client.get(
                f"{GEMINI_API_BASE}/models",
                params={"key": api_key},
            )
            if res.status_code != 200:
                return []
            data = res.json()
            names: list[str] = []
            for item in data.get("models", []):
                methods = item.get("supportedGenerationMethods", [])
                if "generateContent" in methods:
                    raw_name = str(item.get("name", ""))
                    if raw_name.startswith("models/"):
                        raw_name = raw_name[len("models/") :]
                    if raw_name:
                        names.append(raw_name)
            return names[:25]
    except Exception:
        return []


@ai_router.post("/smoke", response_model=GeminiSmokeResponse)
def gemini_smoke(
    request: Request,
    _user: AuthenticatedUser = Depends(get_current_user),
) -> GeminiSmokeResponse:
    """Run one tiny Gemini request using GEMINI_MODEL from env. Never returns the API key."""
    settings: Settings = request.app.state.settings
    model = (settings.gemini_model or "").strip()
    api_key = settings.gemini_api_key.get_secret_value().strip() if settings.gemini_api_key else ""

    if not api_key or not model:
        return GeminiSmokeResponse(
            ok=False,
            model=model or "(unset)",
            latency_ms=0,
            error="GEMINI_API_KEY or GEMINI_MODEL is not configured.",
        )

    started = time.perf_counter()
    try:
        with httpx.Client(timeout=20.0) as client:
            res = client.post(
                f"{GEMINI_API_BASE}/models/{model}:generateContent",
                params={"key": api_key},
                json={
                    "contents": [{"parts": [{"text": "Reply with OK only."}]}],
                    "generationConfig": {"maxOutputTokens": 8},
                },
            )
        latency_ms = int((time.perf_counter() - started) * 1000)

        if res.status_code == 200:
            return GeminiSmokeResponse(ok=True, model=model, latency_ms=latency_ms)

        available = _fetch_accessible_model_names(api_key)
        return GeminiSmokeResponse(
            ok=False,
            model=model,
            latency_ms=latency_ms,
            error=f"Gemini returned HTTP {res.status_code}.",
            available_models=available or None,
        )
    except Exception:
        latency_ms = int((time.perf_counter() - started) * 1000)
        return GeminiSmokeResponse(
            ok=False,
            model=model,
            latency_ms=latency_ms,
            error="Gemini request failed before completing.",
        )


@ai_router.get("/status", response_model=AIStatusResponse)
def read_ai_status(
    request: Request,
    _user: AuthenticatedUser = Depends(get_current_user),
) -> AIStatusResponse:
    """Return non-sensitive AI configuration, tier slot availability, and token usage counters."""
    settings: Settings = request.app.state.settings
    return get_ai_status(settings)


@ai_router.post("/analyze", response_model=AIAnalysisResponse)
def analyze_context(
    body: AIAnalysisRequest,
    request: Request,
    user: AuthenticatedUser = Depends(get_current_user),
) -> AIAnalysisResponse:
    """Run grounded contextual business intelligence. Never writes to Supabase. Rate-limited 12/min."""
    if body.category_id and get_category(body.category_id) is None:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Unknown category_id: {body.category_id}",
        )
    if body.city_id and get_city(body.city_id) is None:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Unknown city_id: {body.city_id}",
        )

    allowed, retry_after = _analyze_rate_limiter.allow(user.id)
    if not allowed:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail=f"AI analysis rate limit reached (12/min). Retry after {retry_after}s.",
            headers={"Retry-After": str(retry_after)},
        )

    settings: Settings = request.app.state.settings
    return generate_business_insight(body, settings, user_id=user.id)
