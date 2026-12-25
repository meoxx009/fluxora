"""Lightweight, zero-dependency reliability & observability primitives.

Includes:
- Thread-safe CircuitBreaker (closed -> open -> half_open) to prevent retry storms.
- Rolling LatencyTracker computing p50 and p95 API latencies.
- Structured JSON request logging middleware with X-Request-ID and security response headers.
  Never logs secrets, tokens, Authorization headers, query strings, or request bodies.
"""

from __future__ import annotations

from collections import deque
import json
import logging
import math
from threading import Lock
import time
import uuid

from starlette.middleware.base import BaseHTTPMiddleware, RequestResponseEndpoint
from starlette.requests import Request
from starlette.responses import Response

_req_logger = logging.getLogger("fluxora.http")


class CircuitBreaker:
    """Thread-safe circuit breaker guarding upstream providers (e.g., Gemini)."""

    def __init__(
        self,
        name: str,
        *,
        failure_threshold: int = 3,
        recovery_timeout_seconds: float = 60.0,
    ) -> None:
        self.name = name
        self.failure_threshold = max(1, failure_threshold)
        self.recovery_timeout_seconds = max(1.0, recovery_timeout_seconds)
        self._lock = Lock()
        self._consecutive_failures = 0
        self._opened_at: float | None = None

    @property
    def state(self) -> str:
        with self._lock:
            if self._opened_at is None:
                return "closed"
            if time.monotonic() - self._opened_at >= self.recovery_timeout_seconds:
                return "half_open"
            return "open"

    def allow_request(self) -> bool:
        with self._lock:
            if self._opened_at is None:
                return True
            if time.monotonic() - self._opened_at >= self.recovery_timeout_seconds:
                # Allow one probe request in half-open state.
                return True
            return False

    def record_success(self) -> None:
        with self._lock:
            self._consecutive_failures = 0
            self._opened_at = None

    def record_failure(self) -> None:
        with self._lock:
            self._consecutive_failures += 1
            if self._consecutive_failures >= self.failure_threshold:
                self._opened_at = time.monotonic()

    def reset(self) -> None:
        with self._lock:
            self._consecutive_failures = 0
            self._opened_at = None


class LatencyTracker:
    """Thread-safe rolling window tracker for p50 / p95 HTTP latency (in ms)."""

    def __init__(self, max_samples: int = 512) -> None:
        self._samples: deque[float] = deque(maxlen=max(16, max_samples))
        self._lock = Lock()

    def record(self, duration_ms: float) -> None:
        with self._lock:
            self._samples.append(max(0.0, duration_ms))

    def snapshot(self) -> dict[str, float | int]:
        with self._lock:
            if not self._samples:
                return {"sample_count": 0, "p50_ms": 0.0, "p95_ms": 0.0}
            ordered = sorted(self._samples)
        n = len(ordered)
        mid = n // 2
        p50 = ordered[mid] if n % 2 == 1 else (ordered[mid - 1] + ordered[mid]) / 2.0
        p95_idx = min(n - 1, max(0, math.ceil(0.95 * n) - 1))
        return {
            "sample_count": n,
            "p50_ms": round(p50, 2),
            "p95_ms": round(ordered[p95_idx], 2),
        }

    def reset(self) -> None:
        with self._lock:
            self._samples.clear()


api_latency_tracker = LatencyTracker(max_samples=512)
gemini_circuit_breaker = CircuitBreaker(
    "gemini",
    failure_threshold=3,
    recovery_timeout_seconds=60.0,
)


def _error_category(status_code: int) -> str | None:
    if status_code < 400:
        return None
    if status_code in {401, 403}:
        return "auth"
    if status_code == 404:
        return "not_found"
    if status_code == 422 or status_code == 400:
        return "validation"
    if status_code == 429:
        return "rate_limit"
    if status_code >= 500:
        return "server_error"
    return "client_error"


class RequestObservabilityMiddleware(BaseHTTPMiddleware):
    """Attach X-Request-ID, standard security headers, latency metrics, and safe structured logs."""

    async def dispatch(self, request: Request, call_next: RequestResponseEndpoint) -> Response:
        incoming_id = request.headers.get("x-request-id", "").strip()
        # Accept only short safe client IDs; otherwise generate a UUID4.
        request_id = (
            incoming_id
            if incoming_id and len(incoming_id) <= 64 and incoming_id.replace("-", "").isalnum()
            else str(uuid.uuid4())
        )
        started = time.perf_counter()
        status_code = 500
        try:
            response = await call_next(request)
            status_code = response.status_code
        except Exception:
            duration_ms = round((time.perf_counter() - started) * 1000.0, 2)
            api_latency_tracker.record(duration_ms)
            _req_logger.error(
                json.dumps(
                    {
                        "event": "http_request",
                        "request_id": request_id,
                        "method": request.method,
                        "path": request.url.path,
                        "status": 500,
                        "duration_ms": duration_ms,
                        "error_category": "unhandled_exception",
                    }
                )
            )
            raise

        duration_ms = round((time.perf_counter() - started) * 1000.0, 2)
        api_latency_tracker.record(duration_ms)

        response.headers["X-Request-ID"] = request_id
        response.headers.setdefault("X-Content-Type-Options", "nosniff")
        response.headers.setdefault("X-Frame-Options", "DENY")
        response.headers.setdefault("Referrer-Policy", "strict-origin-when-cross-origin")

        _req_logger.info(
            json.dumps(
                {
                    "event": "http_request",
                    "request_id": request_id,
                    "method": request.method,
                    "path": request.url.path,
                    "status": status_code,
                    "duration_ms": duration_ms,
                    "error_category": _error_category(status_code),
                }
            )
        )
        return response
