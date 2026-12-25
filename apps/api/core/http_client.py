"""Shared keep-alive httpx.Client pool for warm serverless Supabase/upstream reuse.

Avoids rebuilding TCP + TLS handshakes on every FastAPI request while staying safe
for concurrent threads and cleanly respecting per-request timeouts.
"""

from __future__ import annotations

from threading import Lock

import httpx

_lock = Lock()
_shared_client: httpx.Client | None = None

_DEFAULT_TIMEOUT = httpx.Timeout(connect=5.0, read=10.0, write=10.0, pool=5.0)
_DEFAULT_LIMITS = httpx.Limits(max_connections=32, max_keepalive_connections=16, keepalive_expiry=30.0)


def get_shared_http_client() -> httpx.Client:
    """Return a lazily initialized, pooled httpx.Client instance."""
    global _shared_client
    if _shared_client is None or _shared_client.is_closed:
        with _lock:
            if _shared_client is None or _shared_client.is_closed:
                _shared_client = httpx.Client(
                    timeout=_DEFAULT_TIMEOUT,
                    limits=_DEFAULT_LIMITS,
                    follow_redirects=False,
                )
    return _shared_client


def close_shared_http_client() -> None:
    """Close the shared client cleanly on application shutdown."""
    global _shared_client
    with _lock:
        if _shared_client is not None and not _shared_client.is_closed:
            _shared_client.close()
        _shared_client = None
