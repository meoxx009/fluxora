"""Public paginated supplier directory endpoint (/api/v1/suppliers).

Returns ONLY public curated columns with stable deterministic ordering (`category,name,id`),
max page-size validation, single-query `has_more` detection (`limit + 1`), and 60s TTL caching.
Never exposes private user data or shortlists (those stay strictly under Supabase RLS).
"""

from __future__ import annotations

from urllib.parse import quote

from fastapi import APIRouter, HTTPException, Query, Request, Response, status
import httpx
from pydantic import BaseModel, Field

from core.cache import BoundedTTLCache
from core.config import Settings

suppliers_router = APIRouter(prefix="/suppliers", tags=["suppliers"])

_ALLOWED_CATEGORIES = {"cosmetics", "apparel", "food"}
suppliers_directory_cache: BoundedTTLCache[object] = BoundedTTLCache(
    max_entries=64,
    default_ttl_seconds=60.0,
)


class PublicSupplier(BaseModel):
    id: str
    name: str
    category: str
    state: str | None = None
    city: str | None = None
    product: str | None = None
    moq: str | None = None
    price_range: str | None = None
    website: str | None = None
    source_link: str
    added_on: str


class SupplierListResponse(BaseModel):
    items: list[PublicSupplier] = Field(default_factory=list)
    total_returned: int = 0
    limit: int
    offset: int
    has_more: bool = False
    next_offset: int | None = None


@suppliers_router.get("", response_model=SupplierListResponse)
def list_suppliers(
    request: Request,
    response: Response,
    category: str | None = Query(default=None, max_length=32),
    city: str | None = Query(default=None, max_length=64),
    limit: int = Query(default=20, ge=1, le=50),
    offset: int = Query(default=0, ge=0, le=5000),
) -> SupplierListResponse:
    norm_category = (category or "").strip().lower() or None
    if norm_category and norm_category not in _ALLOWED_CATEGORIES:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Unsupported category '{norm_category}'. Allowed: apparel, cosmetics, food.",
        )

    norm_city = (city or "").strip() or None
    cache_key = f"suppliers:{norm_category or 'all'}:{(norm_city or 'all').lower()}:{limit}:{offset}"
    cached = suppliers_directory_cache.get(cache_key)
    if isinstance(cached, SupplierListResponse):
        response.headers["X-Cache"] = "HIT"
        response.headers["Cache-Control"] = "public, max-age=60, stale-while-revalidate=120"
        return cached

    settings: Settings = request.app.state.settings
    base = (settings.supabase_url or "").strip().rstrip("/")
    svc = (
        settings.supabase_service_role_key.get_secret_value().strip()
        if settings.supabase_service_role_key
        else ""
    )
    if not base or not svc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Supplier directory service is temporarily unavailable.",
        )

    query_parts = [
        "select=id,name,category,state,city,product,moq,price_range,website,source_link,added_on",
        "order=category.asc,name.asc,id.asc",
        f"limit={limit + 1}",
        f"offset={offset}",
    ]
    if norm_category:
        query_parts.append(f"category=eq.{quote(norm_category, safe='')}")
    if norm_city:
        query_parts.append(f"city=eq.{quote(norm_city, safe='')}")

    try:
        with httpx.Client(timeout=10.0) as client:
            resp = client.get(
                f"{base}/rest/v1/suppliers?{'&'.join(query_parts)}",
                headers={"apikey": svc, "Authorization": f"Bearer {svc}"},
            )
    except httpx.HTTPError as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Could not load suppliers right now.",
        ) from exc

    if resp.status_code != 200:
        response.headers["X-Cache"] = "MISS"
        return SupplierListResponse(
            items=[],
            total_returned=0,
            limit=limit,
            offset=offset,
            has_more=False,
            next_offset=None,
        )

    raw_items = resp.json()
    has_more = isinstance(raw_items, list) and len(raw_items) > limit
    page_rows = raw_items[:limit] if isinstance(raw_items, list) else []
    items = [
        PublicSupplier(
            id=str(row["id"]),
            name=str(row["name"]),
            category=str(row["category"]),
            state=row.get("state"),
            city=row.get("city"),
            product=row.get("product"),
            moq=row.get("moq"),
            price_range=row.get("price_range"),
            website=row.get("website"),
            source_link=str(row["source_link"]),
            added_on=str(row["added_on"]),
        )
        for row in page_rows
        if isinstance(row, dict)
    ]
    payload = SupplierListResponse(
        items=items,
        total_returned=len(items),
        limit=limit,
        offset=offset,
        has_more=has_more,
        next_offset=offset + len(items) if has_more else None,
    )
    suppliers_directory_cache.set(cache_key, payload)
    response.headers["X-Cache"] = "MISS"
    response.headers["Cache-Control"] = "public, max-age=60, stale-while-revalidate=120"
    return payload
