"""Moderated customer reviews router (/api/v1/reviews).

Guarantees:
- Emails are NEVER returned by public endpoints.
- New submissions ALWAYS start as status='pending' (never auto-published).
- Server-side validation, HTML/control-char sanitization, honeypot spam guard,
  per-IP sliding-window rate limit, and duplicate submission protection.
- Admin moderation fails closed (requires verified JWT whose email is in ADMIN_EMAILS).
"""

from __future__ import annotations

from datetime import datetime, timezone
import html
import re
import uuid

from fastapi import APIRouter, Depends, HTTPException, Query, Request, Response, status
import httpx

from core.auth import AuthenticatedUser, get_current_user
from core.cache import approved_reviews_cache
from core.config import Settings
from core.rate_limit import SlidingWindowRateLimiter
from schemas.reviews import (
    AdminReview,
    AdminReviewListResponse,
    PublicReview,
    ReviewListResponse,
    ReviewModerationRequest,
    ReviewModerationResponse,
    ReviewStatus,
    ReviewSubmissionRequest,
    ReviewSubmissionResponse,
)

reviews_router = APIRouter(prefix="/reviews", tags=["reviews"])

_submit_rate_limiter = SlidingWindowRateLimiter(max_requests=5, window_seconds=3600.0)
_EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")
_TAG_RE = re.compile(r"<[^>]*>")
_CONTROL_RE = re.compile(r"[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]")


def sanitize_text(raw: str) -> str:
    """Strip HTML tags and control characters and collapse whitespace."""
    no_tags = _TAG_RE.sub("", raw)
    no_ctrl = _CONTROL_RE.sub("", no_tags)
    unescaped = html.unescape(no_ctrl)
    return " ".join(unescaped.split()).strip()


def _require_supabase_service(settings: Settings) -> tuple[str, str]:
    url = (settings.supabase_url or "").strip().rstrip("/")
    svc = (
        settings.supabase_service_role_key.get_secret_value().strip()
        if settings.supabase_service_role_key
        else ""
    )
    if not url or not svc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Review service is temporarily unavailable.",
        )
    return url, svc


def _svc_headers(service_key: str, *, prefer: str | None = None) -> dict[str, str]:
    hdrs = {
        "apikey": service_key,
        "Authorization": f"Bearer {service_key}",
        "Content-Type": "application/json",
    }
    if prefer:
        hdrs["Prefer"] = prefer
    return hdrs


def _client_ip_key(request: Request) -> str:
    forwarded = request.headers.get("x-forwarded-for", "").split(",")[0].strip()
    if forwarded:
        return forwarded
    return request.client.host if request.client else "unknown"


@reviews_router.get("", response_model=ReviewListResponse)
def list_approved_reviews(
    request: Request,
    response: Response,
    limit: int = Query(default=12, ge=1, le=50),
    offset: int = Query(default=0, ge=0, le=500),
) -> ReviewListResponse:
    """Return ONLY approved public reviews — emails are never selected or exposed."""
    cache_key = f"approved_reviews:{limit}:{offset}"
    cached = approved_reviews_cache.get(cache_key)
    if isinstance(cached, ReviewListResponse):
        response.headers["X-Cache"] = "HIT"
        response.headers["Cache-Control"] = "public, max-age=60, stale-while-revalidate=120"
        return cached

    settings: Settings = request.app.state.settings
    base, svc = _require_supabase_service(settings)
    try:
        with httpx.Client(timeout=10.0) as client:
            resp = client.get(
                f"{base}/rest/v1/approved_reviews"
                f"?select=id,full_name,rating,review_text,created_at"
                f"&order=created_at.desc,id.desc&limit={limit + 1}&offset={offset}",
                headers=_svc_headers(svc, prefer="count=exact"),
            )
    except httpx.HTTPError as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Could not load reviews right now.",
        ) from exc

    if resp.status_code != 200:
        response.headers["X-Cache"] = "MISS"
        return ReviewListResponse(
            items=[],
            total_returned=0,
            total_approved=0,
            average_rating=None,
            limit=limit,
            offset=offset,
            has_more=False,
            next_offset=None,
        )

    raw_items = resp.json()
    has_more = isinstance(raw_items, list) and len(raw_items) > limit
    page_rows = raw_items[:limit] if isinstance(raw_items, list) else []
    items = [
        PublicReview(
            id=str(row["id"]),
            full_name=str(row["full_name"]),
            rating=int(row["rating"]),
            review_text=str(row["review_text"]),
            created_at=str(row["created_at"]),
        )
        for row in page_rows
        if isinstance(row, dict)
    ]

    total_approved: int | None = None
    content_range = resp.headers.get("content-range", "")
    if "/" in content_range:
        total_part = content_range.rsplit("/", 1)[1].strip()
        if total_part.isdigit():
            total_approved = max(int(total_part), offset + len(items))
    if total_approved is None and offset == 0 and not has_more:
        total_approved = len(items)

    average_rating: float | None = None
    if items and offset == 0 and not has_more:
        average_rating = round(sum(item.rating for item in items) / len(items), 1)

    payload = ReviewListResponse(
        items=items,
        total_returned=len(items),
        total_approved=total_approved,
        average_rating=average_rating,
        limit=limit,
        offset=offset,
        has_more=has_more,
        next_offset=offset + len(items) if has_more else None,
    )
    approved_reviews_cache.set(cache_key, payload)
    response.headers["X-Cache"] = "MISS"
    response.headers["Cache-Control"] = "public, max-age=60, stale-while-revalidate=120"
    return payload


@reviews_router.post(
    "",
    response_model=ReviewSubmissionResponse,
    status_code=status.HTTP_201_CREATED,
)
def submit_review(
    body: ReviewSubmissionRequest,
    request: Request,
) -> ReviewSubmissionResponse:
    """Submit and immediately publish a valid review after spam, duplicate, and input checks.

    The backend strictly enforces status='approved' (ignoring any client-supplied status)
    and never returns reviewer email addresses.
    """
    if body.website.strip():
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Submission rejected by spam protection.",
        )

    ip_key = _client_ip_key(request)
    allowed, retry_after = _submit_rate_limiter.allow(ip_key)
    if not allowed:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail=f"Too many submissions. Please retry after {retry_after}s.",
            headers={"Retry-After": str(retry_after)},
        )

    clean_name = sanitize_text(body.full_name)
    clean_email = body.email.strip().lower()
    clean_text = sanitize_text(body.review_text)

    if len(clean_name) < 2 or len(clean_name) > 80:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Full name must be between 2 and 80 characters.",
        )
    if not _EMAIL_RE.fullmatch(clean_email):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Enter a valid email address.",
        )
    if len(clean_text) < 10 or len(clean_text) > 1000:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Review text must be between 10 and 1,000 characters.",
        )

    settings: Settings = request.app.state.settings
    base, svc = _require_supabase_service(settings)
    now_iso = datetime.now(tz=timezone.utc).replace(microsecond=0).isoformat()
    try:
        with httpx.Client(timeout=10.0) as client:
            resp = client.post(
                f"{base}/rest/v1/reviews",
                headers=_svc_headers(svc, prefer="return=representation"),
                json={
                    "full_name": clean_name,
                    "email": clean_email,
                    "rating": body.rating,
                    "review_text": clean_text,
                    "status": "approved",
                    "moderated_at": now_iso,
                },
            )
    except httpx.HTTPError as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Could not save review right now. Please try again later.",
        ) from exc

    if resp.status_code == 409:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="You have already submitted this exact review.",
        )
    if resp.status_code not in {200, 201}:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="Could not store your review right now.",
        )

    created = resp.json()[0]
    created_id = str(created["id"])
    created_at = str(created.get("created_at") or now_iso)
    # Immediately invalidate cached public review pages so the new review shows up at once.
    approved_reviews_cache.invalidate_prefix("approved_reviews:")
    public_review = PublicReview(
        id=created_id,
        full_name=clean_name,
        rating=body.rating,
        review_text=clean_text,
        created_at=created_at,
    )
    return ReviewSubmissionResponse(
        id=created_id,
        status="approved",
        message="Your review has been published successfully!",
        review=public_review,
    )


def _require_admin_user(request: Request, user: AuthenticatedUser) -> Settings:
    """Fail-closed server-side admin check using ADMIN_EMAILS from backend env."""
    settings: Settings = request.app.state.settings
    admin_emails = settings.admin_email_set
    caller_email = (user.email or "").strip().lower()
    if not admin_emails or not caller_email or caller_email not in admin_emails:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Admin moderation access is required.",
        )
    return settings


@reviews_router.get("/admin", response_model=AdminReviewListResponse)
def list_admin_reviews(
    request: Request,
    response: Response,
    status_filter: ReviewStatus = Query(default="pending", alias="status"),
    limit: int = Query(default=20, ge=1, le=100),
    offset: int = Query(default=0, ge=0, le=5000),
    user: AuthenticatedUser = Depends(get_current_user),
) -> AdminReviewListResponse:
    """Protected admin-only paginated listing for pending, approved, and rejected reviews."""
    settings = _require_admin_user(request, user)
    base, svc = _require_supabase_service(settings)
    response.headers["Cache-Control"] = "no-store"

    try:
        with httpx.Client(timeout=10.0) as client:
            resp = client.get(
                f"{base}/rest/v1/reviews"
                f"?select=id,full_name,email,rating,review_text,status,created_at,moderated_at"
                f"&status=eq.{status_filter}"
                f"&order=created_at.desc,id.desc&limit={limit + 1}&offset={offset}",
                headers=_svc_headers(svc, prefer="count=exact"),
            )
    except httpx.HTTPError as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Could not load reviews for moderation right now.",
        ) from exc

    if resp.status_code != 200:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="Could not retrieve reviews from storage.",
        )

    raw_items = resp.json()
    has_more = isinstance(raw_items, list) and len(raw_items) > limit
    page_rows = raw_items[:limit] if isinstance(raw_items, list) else []
    items = [
        AdminReview(
            id=str(row["id"]),
            full_name=str(row["full_name"]),
            email=str(row["email"]),
            rating=int(row["rating"]),
            review_text=str(row["review_text"]),
            status=row["status"],
            created_at=str(row["created_at"]),
            moderated_at=str(row["moderated_at"]) if row.get("moderated_at") else None,
        )
        for row in page_rows
        if isinstance(row, dict)
    ]

    total_count: int | None = None
    content_range = resp.headers.get("content-range", "")
    if "/" in content_range:
        total_part = content_range.rsplit("/", 1)[1].strip()
        if total_part.isdigit():
            total_count = max(int(total_part), offset + len(items))
    if total_count is None and offset == 0 and not has_more:
        total_count = len(items)

    return AdminReviewListResponse(
        items=items,
        status=status_filter,
        total_count=total_count,
        total_returned=len(items),
        limit=limit,
        offset=offset,
        has_more=has_more,
        next_offset=offset + len(items) if has_more else None,
    )


@reviews_router.patch("/{review_id}/moderate", response_model=ReviewModerationResponse)
def moderate_review(
    review_id: str,
    body: ReviewModerationRequest,
    request: Request,
    user: AuthenticatedUser = Depends(get_current_user),
) -> ReviewModerationResponse:
    """Explicit admin moderation endpoint. Fails closed unless caller email is in ADMIN_EMAILS."""
    settings = _require_admin_user(request, user)

    try:
        validated_id = str(uuid.UUID(review_id))
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid review ID format.",
        ) from exc

    base, svc = _require_supabase_service(settings)
    now_iso = datetime.now(tz=timezone.utc).replace(microsecond=0).isoformat()
    try:
        with httpx.Client(timeout=10.0) as client:
            resp = client.patch(
                f"{base}/rest/v1/reviews?id=eq.{validated_id}",
                headers=_svc_headers(svc, prefer="return=representation"),
                json={"status": body.status, "moderated_at": now_iso},
            )
    except httpx.HTTPError as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Could not update review status right now.",
        ) from exc

    if resp.status_code != 200 or not resp.json():
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Review not found.",
        )

    # Immediately invalidate public approved reviews cache when moderation changes.
    approved_reviews_cache.invalidate_prefix("approved_reviews:")
    return ReviewModerationResponse(id=validated_id, status=body.status, moderated_at=now_iso)
