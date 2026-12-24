"""Business Blueprint router (/api/v1/blueprint)."""

from __future__ import annotations

import re

from fastapi import APIRouter, Depends, HTTPException, Request, status
from fastapi.responses import Response
import httpx

from core.auth import AuthenticatedUser, get_current_user
from core.config import Settings
from core.rate_limit import SlidingWindowRateLimiter
from schemas.blueprint import (
    BlueprintExplainRequest,
    BlueprintExplanation,
    BlueprintPdfRequest,
    BlueprintSnapshot,
)
from services.blueprint_ai import generate_blueprint_explanation
from services.blueprint_data import assemble_blueprint_snapshot
from services.blueprint_pdf import render_blueprint_pdf

blueprint_router = APIRouter(prefix="/blueprint", tags=["blueprint"])

_explain_rate_limiter = SlidingWindowRateLimiter(max_requests=10, window_seconds=60.0)
_pdf_rate_limiter = SlidingWindowRateLimiter(max_requests=6, window_seconds=60.0)
_SAFE_FILENAME_RE = re.compile(r"[^a-z0-9-]+")


def _svc_headers(service_key: str, *, prefer: str | None = None) -> dict[str, str]:
    hdrs = {
        "apikey": service_key,
        "Authorization": f"Bearer {service_key}",
        "Content-Type": "application/json",
    }
    if prefer:
        hdrs["Prefer"] = prefer
    return hdrs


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
            detail="Supabase server configuration is missing.",
        )
    return url, svc


def _load_owned_snapshot(
    client: httpx.Client,
    base: str,
    svc: str,
    idea_id: str,
    user_id: str,
) -> BlueprintSnapshot:
    hdrs = _svc_headers(svc)

    # Strict ownership check: caller must own the idea.
    idea_resp = client.get(
        f"{base}/rest/v1/ideas?id=eq.{idea_id}&user_id=eq.{user_id}"
        "&select=id,title,business_type,city,budget_inr,created_at,updated_at",
        headers=hdrs,
    )
    if idea_resp.status_code != 200 or not idea_resp.json():
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Idea not found.")
    idea_row = idea_resp.json()[0]

    fin_resp = client.get(
        f"{base}/rest/v1/finance_inputs?idea_id=eq.{idea_id}&user_id=eq.{user_id}"
        "&select=inputs,outputs,updated_at",
        headers=hdrs,
    )
    finance_row = fin_resp.json()[0] if fin_resp.status_code == 200 and fin_resp.json() else None

    sim_resp = client.get(
        f"{base}/rest/v1/simulations?idea_id=eq.{idea_id}&user_id=eq.{user_id}"
        "&select=id,name,assumptions,result,created_at&order=created_at.desc&limit=4",
        headers=hdrs,
    )
    simulation_rows = sim_resp.json() if sim_resp.status_code == 200 else []

    radar_resp = client.get(
        f"{base}/rest/v1/radar_results?idea_id=eq.{idea_id}&user_id=eq.{user_id}"
        "&select=id,results,created_at&order=created_at.desc&limit=1",
        headers=hdrs,
    )
    radar_row = (
        radar_resp.json()[0] if radar_resp.status_code == 200 and radar_resp.json() else None
    )

    legal_rules_resp = client.get(
        f"{base}/rest/v1/legal_rules?select=id,category,state,step_order,title,authority,official_link,last_verified",
        headers=hdrs,
    )
    legal_rules_rows = legal_rules_resp.json() if legal_rules_resp.status_code == 200 else []

    legal_prog_resp = client.get(
        f"{base}/rest/v1/legal_progress?idea_id=eq.{idea_id}&user_id=eq.{user_id}"
        "&select=rule_id,done",
        headers=hdrs,
    )
    legal_progress_rows = legal_prog_resp.json() if legal_prog_resp.status_code == 200 else []

    legal_cond_resp = client.get(
        f"{base}/rest/v1/legal_conditions?idea_id=eq.{idea_id}&user_id=eq.{user_id}"
        "&select=answers,updated_at",
        headers=hdrs,
    )
    legal_conditions_row = (
        legal_cond_resp.json()[0]
        if legal_cond_resp.status_code == 200 and legal_cond_resp.json()
        else None
    )

    sup_resp = client.get(
        f"{base}/rest/v1/suppliers?select=id,name,category,state,city,product,moq,price_range,website,source_link,added_on",
        headers=hdrs,
    )
    suppliers_rows = sup_resp.json() if sup_resp.status_code == 200 else []

    shortlist_resp = client.get(
        f"{base}/rest/v1/supplier_shortlist?idea_id=eq.{idea_id}&user_id=eq.{user_id}"
        "&select=supplier_id",
        headers=hdrs,
    )
    shortlist_rows = shortlist_resp.json() if shortlist_resp.status_code == 200 else []

    return assemble_blueprint_snapshot(
        idea_row=idea_row,
        finance_row=finance_row,
        simulation_rows=simulation_rows,
        radar_row=radar_row,
        legal_rules_rows=legal_rules_rows,
        legal_progress_rows=legal_progress_rows,
        legal_conditions_row=legal_conditions_row,
        suppliers_rows=suppliers_rows,
        shortlist_rows=shortlist_rows,
    )


def _safe_pdf_filename(title: str) -> str:
    slug = _SAFE_FILENAME_RE.sub("-", title.strip().lower()).strip("-") or "idea"
    return f"fluxora-blueprint-{slug[:48]}.pdf"


@blueprint_router.get("/{idea_id}", response_model=BlueprintSnapshot)
def preview_blueprint(
    idea_id: str,
    request: Request,
    user: AuthenticatedUser = Depends(get_current_user),
) -> BlueprintSnapshot:
    """Return owner-only assembled Blueprint snapshot from SAVED rows only."""
    settings: Settings = request.app.state.settings
    base, svc = _require_supabase_service(settings)
    with httpx.Client(timeout=15.0) as client:
        return _load_owned_snapshot(client, base, svc, idea_id, user.id)


@blueprint_router.post("/explain", response_model=BlueprintExplanation)
def explain_blueprint(
    body: BlueprintExplainRequest,
    request: Request,
    user: AuthenticatedUser = Depends(get_current_user),
) -> BlueprintExplanation:
    """Generate a grounded AI explanation (or labelled template fallback). Rate-limited 10/min."""
    allowed, retry_after = _explain_rate_limiter.allow(user.id)
    if not allowed:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail=f"AI explain rate limit reached (10/min). Retry after {retry_after}s.",
            headers={"Retry-After": str(retry_after)},
        )

    settings: Settings = request.app.state.settings
    base, svc = _require_supabase_service(settings)
    api_key = settings.gemini_api_key.get_secret_value() if settings.gemini_api_key else None
    model = settings.gemini_model

    with httpx.Client(timeout=15.0) as client:
        snapshot = _load_owned_snapshot(client, base, svc, body.idea_id, user.id)

    return generate_blueprint_explanation(snapshot, api_key=api_key, model=model)


@blueprint_router.post("/pdf")
def export_blueprint_pdf(
    body: BlueprintPdfRequest,
    request: Request,
    user: AuthenticatedUser = Depends(get_current_user),
) -> Response:
    """Export PDF from SAVED results only (requires confirmed=true, owner-only, 6/min)."""
    if not body.confirmed:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Explicit confirmation is required before exporting the Blueprint PDF.",
        )

    allowed, retry_after = _pdf_rate_limiter.allow(user.id)
    if not allowed:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail=f"PDF export rate limit reached (6/min). Retry after {retry_after}s.",
            headers={"Retry-After": str(retry_after)},
        )

    settings: Settings = request.app.state.settings
    base, svc = _require_supabase_service(settings)
    api_key = settings.gemini_api_key.get_secret_value() if settings.gemini_api_key else None
    model = settings.gemini_model

    with httpx.Client(timeout=15.0) as client:
        snapshot = _load_owned_snapshot(client, base, svc, body.idea_id, user.id)

        if body.include_ai_summary:
            snapshot.explanation = generate_blueprint_explanation(
                snapshot, api_key=api_key, model=model
            )

        pdf_bytes = render_blueprint_pdf(snapshot)

        # Save frozen snapshot copy (best-effort audit trail in public.blueprints).
        client.post(
            f"{base}/rest/v1/blueprints",
            headers=_svc_headers(svc, prefer="return=minimal"),
            json={
                "idea_id": snapshot.idea.id,
                "user_id": user.id,
                "snapshot": snapshot.model_dump(),
            },
        )

    filename = _safe_pdf_filename(snapshot.idea.title)
    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )
