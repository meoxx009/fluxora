from typing import Literal

from pydantic import BaseModel


class HealthResponse(BaseModel):
    status: Literal["ok"]
    service: str
    env: str
    config_loaded: bool


class HealthTelemetryResponse(BaseModel):
    status: Literal["ok"]
    service: str
    env: str
    config_loaded: bool
    latency_p50_ms: float
    latency_p95_ms: float
    sample_count: int
    gemini_circuit_state: str
