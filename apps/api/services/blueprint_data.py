"""Blueprint snapshot assembler reading SAVED DB rows ONLY (zero recomputation)."""

from __future__ import annotations

from datetime import datetime, timezone
from typing import Any

from schemas.blueprint import (
    BlueprintFinanceSection,
    BlueprintIdeaSection,
    BlueprintLegalRuleItem,
    BlueprintLegalSection,
    BlueprintRadarSection,
    BlueprintSimulationItem,
    BlueprintSimulationSection,
    BlueprintSnapshot,
    BlueprintSupplierItem,
    BlueprintSuppliersSection,
)

BLUEPRINT_DISCLAIMERS: list[str] = [
    "Estimates are based on user-supplied assumptions, not guaranteed results.",
    "Legal information is guidance, not legal advice. Confirm with a CA or lawyer.",
    "Suppliers are curated from public sources. Not a quality guarantee.",
    "Google Trends values show relative interest comparable only within one category, not exact demand.",
]


def parse_iso_datetime(raw: str | None) -> datetime | None:
    if not raw or not isinstance(raw, str):
        return None
    try:
        dt = datetime.fromisoformat(raw.replace("Z", "+00:00"))
        if dt.tzinfo is None:
            dt = dt.replace(tzinfo=timezone.utc)
        return dt
    except ValueError:
        return None


def format_inr(value: float | int | None) -> str:
    """Format a number in Indian numbering style with the ₹ symbol (no recomputation)."""
    if value is None:
        return "—"
    try:
        num = float(value)
    except (TypeError, ValueError):
        return "—"
    negative = num < 0
    rounded = int(round(abs(num)))
    s = str(rounded)
    if len(s) > 3:
        last3 = s[-3:]
        rest = s[:-3]
        chunks: list[str] = []
        while len(rest) > 2:
            chunks.insert(0, rest[-2:])
            rest = rest[:-2]
        if rest:
            chunks.insert(0, rest)
        formatted = ",".join(chunks) + "," + last3
    else:
        formatted = s
    # Use ASCII hyphen-minus '-' so NotoSans renders negative amounts reliably in ReportLab PDFs
    # (U+2212 '−' is absent from NotoSans-Regular.ttf and would be silently dropped).
    return f"-₹{formatted}" if negative else f"₹{formatted}"


def is_simulation_out_of_date(
    finance_updated_at: str | None,
    simulation_created_at: str | None,
) -> bool:
    fin_dt = parse_iso_datetime(finance_updated_at)
    sim_dt = parse_iso_datetime(simulation_created_at)
    if fin_dt is None or sim_dt is None:
        return False
    return fin_dt > sim_dt


def assemble_blueprint_snapshot(
    *,
    idea_row: dict[str, Any],
    finance_row: dict[str, Any] | None = None,
    simulation_rows: list[dict[str, Any]] | None = None,
    radar_row: dict[str, Any] | None = None,
    legal_rules_rows: list[dict[str, Any]] | None = None,
    legal_progress_rows: list[dict[str, Any]] | None = None,
    legal_conditions_row: dict[str, Any] | None = None,
    suppliers_rows: list[dict[str, Any]] | None = None,
    shortlist_rows: list[dict[str, Any]] | None = None,
    generated_at: str | None = None,
) -> BlueprintSnapshot:
    """Build a frozen BlueprintSnapshot purely from saved database rows."""
    timestamp = generated_at or datetime.now(tz=timezone.utc).replace(microsecond=0).isoformat()

    idea = BlueprintIdeaSection(
        id=str(idea_row["id"]),
        title=str(idea_row.get("title") or ""),
        business_type=str(idea_row.get("business_type") or ""),
        city=str(idea_row.get("city") or ""),
        budget_inr=int(idea_row.get("budget_inr") or 0),
        created_at=idea_row.get("created_at"),
        updated_at=idea_row.get("updated_at"),
    )

    if finance_row and isinstance(finance_row.get("inputs"), dict):
        finance = BlueprintFinanceSection(
            done=True,
            updated_at=finance_row.get("updated_at"),
            inputs=finance_row.get("inputs"),
            outputs=finance_row.get("outputs") if isinstance(finance_row.get("outputs"), dict) else None,
        )
    else:
        finance = BlueprintFinanceSection(done=False)

    sim_items: list[BlueprintSimulationItem] = []
    for row in simulation_rows or []:
        if isinstance(row.get("assumptions"), dict) and isinstance(row.get("result"), dict):
            sim_items.append(
                BlueprintSimulationItem(
                    id=str(row["id"]),
                    name=str(row.get("name") or "Scenario"),
                    created_at=row.get("created_at"),
                    assumptions=row["assumptions"],
                    result=row["result"],
                )
            )
    sim_items.sort(key=lambda item: item.created_at or "", reverse=True)
    latest_sim = sim_items[0] if sim_items else None
    out_of_date = bool(
        latest_sim and finance.done and is_simulation_out_of_date(finance.updated_at, latest_sim.created_at)
    )
    simulation = BlueprintSimulationSection(
        done=latest_sim is not None,
        out_of_date=out_of_date,
        out_of_date_note=(
            "Simulation is out of date — Finance inputs were updated after this simulation was saved."
            if out_of_date
            else None
        ),
        latest=latest_sim,
        recent_scenarios=sim_items[:3],
    )

    if radar_row and isinstance(radar_row.get("results"), dict):
        radar = BlueprintRadarSection(
            done=True,
            created_at=radar_row.get("created_at"),
            results=radar_row["results"],
        )
    else:
        radar = BlueprintRadarSection(done=False)

    done_map: dict[str, bool] = {
        str(row["rule_id"]): bool(row.get("done"))
        for row in (legal_progress_rows or [])
        if row.get("rule_id")
    }
    answers_raw = legal_conditions_row.get("answers") if legal_conditions_row else {}
    condition_answers = (
        {str(k): str(v) for k, v in answers_raw.items()}
        if isinstance(answers_raw, dict)
        else {}
    )
    legal_items: list[BlueprintLegalRuleItem] = []
    for r in legal_rules_rows or []:
        rid = str(r["id"])
        if rid in done_map:
            legal_items.append(
                BlueprintLegalRuleItem(
                    id=rid,
                    category=str(r.get("category") or ""),
                    state=str(r.get("state") or ""),
                    step_order=int(r.get("step_order") or 0),
                    title=str(r.get("title") or ""),
                    authority=str(r.get("authority") or ""),
                    official_link=str(r.get("official_link") or ""),
                    last_verified=str(r.get("last_verified") or ""),
                    done=done_map[rid],
                )
            )
    legal_items.sort(key=lambda item: (item.category, item.state, item.step_order))
    legal_has_data = bool(legal_items or condition_answers)
    legal_note: str | None = None
    if not (legal_rules_rows or []):
        legal_note = "No verified legal rules imported into public.legal_rules yet."
    elif not legal_items and condition_answers:
        legal_note = "Business condition answers saved; no checklist ticks saved yet."
    legal = BlueprintLegalSection(
        done=legal_has_data,
        rules_total=len(legal_items),
        rules_done=sum(1 for i in legal_items if i.done),
        condition_answers=condition_answers,
        conditions_updated_at=legal_conditions_row.get("updated_at") if legal_conditions_row else None,
        rules=legal_items,
        note=legal_note,
    )

    shortlisted_ids = {
        str(row["supplier_id"])
        for row in (shortlist_rows or [])
        if row.get("supplier_id")
    }
    supplier_items: list[BlueprintSupplierItem] = []
    for sup in suppliers_rows or []:
        sid = str(sup["id"])
        if sid in shortlisted_ids:
            supplier_items.append(
                BlueprintSupplierItem(
                    id=sid,
                    name=str(sup.get("name") or ""),
                    category=str(sup.get("category") or ""),
                    state=sup.get("state"),
                    city=sup.get("city"),
                    product=sup.get("product"),
                    moq=sup.get("moq"),
                    price_range=sup.get("price_range"),
                    website=sup.get("website"),
                    source_link=str(sup.get("source_link") or ""),
                    added_on=str(sup.get("added_on") or ""),
                )
            )
    supplier_items.sort(key=lambda item: item.name.lower())
    suppliers_note = (
        "No curated suppliers imported into public.suppliers yet."
        if not (suppliers_rows or [])
        else None
    )
    suppliers = BlueprintSuppliersSection(
        done=len(supplier_items) > 0,
        shortlisted_count=len(supplier_items),
        items=supplier_items,
        note=suppliers_note,
    )

    return BlueprintSnapshot(
        generated_at=timestamp,
        idea=idea,
        finance=finance,
        simulation=simulation,
        radar=radar,
        legal=legal,
        suppliers=suppliers,
        disclaimers=list(BLUEPRINT_DISCLAIMERS),
    )
