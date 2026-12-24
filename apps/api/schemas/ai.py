from pydantic import BaseModel, Field


class MeResponse(BaseModel):
    id: str
    email: str | None


class DeleteAccountRequest(BaseModel):
    confirmation: str = Field(..., min_length=1, max_length=32)


class DeleteAccountResponse(BaseModel):
    deleted: bool
    user_id: str


class GeminiSmokeResponse(BaseModel):
    ok: bool
    model: str
    latency_ms: int
    error: str | None = None
    available_models: list[str] | None = None
