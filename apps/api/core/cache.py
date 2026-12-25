"""Zero-dependency, thread-safe bounded TTL cache for public, non-private data.

Important security rule:
- Only cache PUBLIC responses (e.g., approved reviews, public reference metadata).
- NEVER share private financial records, idea rows, or user-specific AI explanations
  without a verified user_id inside the key (AI uses its own SHA-256 user-scoped cache).
"""

from __future__ import annotations

from threading import Lock
import time
from typing import Generic, TypeVar

T = TypeVar("T")


class BoundedTTLCache(Generic[T]):
    """Thread-safe in-memory TTL cache with bounded capacity and invalidation helpers."""

    def __init__(self, *, max_entries: int = 128, default_ttl_seconds: float = 60.0) -> None:
        self.max_entries = max(1, max_entries)
        self.default_ttl_seconds = max(0.0, default_ttl_seconds)
        self._lock = Lock()
        self._store: dict[str, tuple[float, T]] = {}
        self._hits = 0
        self._misses = 0

    def get(self, key: str) -> T | None:
        now = time.monotonic()
        with self._lock:
            entry = self._store.get(key)
            if entry is None:
                self._misses += 1
                return None
            expires_at, value = entry
            if now >= expires_at:
                self._store.pop(key, None)
                self._misses += 1
                return None
            self._hits += 1
            return value

    def set(self, key: str, value: T, ttl_seconds: float | None = None) -> None:
        ttl = self.default_ttl_seconds if ttl_seconds is None else max(0.0, ttl_seconds)
        if ttl <= 0:
            return
        expires_at = time.monotonic() + ttl
        with self._lock:
            if key not in self._store and len(self._store) >= self.max_entries:
                oldest_key = min(self._store, key=lambda k: self._store[k][0])
                self._store.pop(oldest_key, None)
            self._store[key] = (expires_at, value)

    def invalidate_prefix(self, prefix: str) -> int:
        with self._lock:
            keys = [k for k in self._store if k.startswith(prefix)]
            for k in keys:
                self._store.pop(k, None)
            return len(keys)

    def clear(self) -> None:
        with self._lock:
            self._store.clear()
            self._hits = 0
            self._misses = 0

    def stats(self) -> dict[str, int]:
        with self._lock:
            return {
                "entries": len(self._store),
                "hits": self._hits,
                "misses": self._misses,
            }


# Public approved reviews cache (60s TTL, invalidated immediately on admin moderation).
approved_reviews_cache: BoundedTTLCache[object] = BoundedTTLCache(
    max_entries=64,
    default_ttl_seconds=60.0,
)
