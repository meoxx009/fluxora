import time

from fastapi import APIRouter, Depends, Request
import httpx

from core.auth import AuthenticatedUser, get_current_user
from core.config import Settings
from schemas.ai import GeminiSmokeResponse, MeResponse

me_router = APIRouter(tags=["auth"])
ai_router = APIRouter(prefix="/ai", tags=["ai"])

GEMINI_API_BASE = "https://generativelanguage.googleapis.com/v1beta"


@me_router.get("/me", response_model=MeResponse)
def read_me(user: AuthenticatedUser = Depends(get_current_user)) -> MeResponse:
    """Return only the verified user's id and email."""
    return MeResponse(id=user.id, email=user.email)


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
