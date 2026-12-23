from pydantic import BaseModel


class MeResponse(BaseModel):
    id: str
    email: str | None


class GeminiSmokeResponse(BaseModel):
    ok: bool
    model: str
    latency_ms: int
    error: str | None = None
    available_models: list[str] | None = None
