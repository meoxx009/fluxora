"""Deterministic Opportunity Radar scoring and fair ranking logic (PROMPT 8A/8B).

Rules:
- Re-weighted average over available signals only (never score unavailable as 0).
- Rank niches ONLY on signals available for ALL niches in the category;
  extra signals available on some niches are still shown with included_in_ranking=False.
- Minimum threshold to show any score: >= 2 ranking signals AND >= 40% total weight.
- Supplier availability matches niche supplier_keywords against supplier.product (NOT category alone).
- Empty suppliers table -> unavailable (NOT 0).
"""

from __future__ import annotations

from dataclasses import dataclass
from typing import Any

from schemas.radar import (
    ConfidenceLevel,
    NicheRadarResult,
    RadarCategory,
    RadarRunResponse,
    RadarSignalKey,
    RadarSignalResult,
)
from scripts.validate_niches import NicheEntry
from services.radar_providers import (
    CompetitionGapProvider,
    TrendsFetchResult,
    UnavailableCompetitionGapProvider,
)

SIGNAL_WEIGHTS: dict[RadarSignalKey, int] = {
    "search_interest": 25,
    "competition_gap": 25,
    "budget_fit": 20,
    "supplier_availability": 15,
    "price_headroom": 10,
    "social_buzz": 5,
}

SIGNAL_LABELS: dict[RadarSignalKey, str] = {
    "search_interest": "Search interest",
    "competition_gap": "Competition gap",
    "budget_fit": "Budget fit",
    "supplier_availability": "Supplier availability",
    "price_headroom": "Price headroom",
    "social_buzz": "Social buzz",
}

MIN_SIGNALS_FOR_SCORE = 2
MIN_WEIGHT_FOR_SCORE = 40

COMPARABILITY_NOTE = (
    "Google Trends values show relative interest and are comparable only within this category — "
    "not exact demand or cross-category volume."
)
RADAR_DISCLAIMER = (
    "Scores reflect only available signals (unavailable signals are excluded, never treated as 0). "
    "No AI model invents or adjusts signal scores."
)


@dataclass(frozen=True)
class SupplierSummary:
    id: str
    category: str
    state: str | None
    product: str | None


def compute_budget_fit(
    budget_inr: int | None,
    min_viable_budget_inr: int,
    recommended_budget_inr: int,
) -> tuple[str, int | None, str]:
    if budget_inr is None or budget_inr <= 0:
        return "unavailable", None, "Idea budget not provided."
    if min_viable_budget_inr <= 0:
        return "unavailable", None, "Minimum viable budget missing in niches taxonomy."

    if budget_inr < min_viable_budget_inr:
        score = int(round(max(0.0, (budget_inr / min_viable_budget_inr) * 59.0)))
        note = (
            f"Below min viable budget (₹{min_viable_budget_inr:,}); "
            "launch scope would need to shrink."
        )
    elif budget_inr < recommended_budget_inr:
        span = max(1, recommended_budget_inr - min_viable_budget_inr)
        score = int(round(60.0 + ((budget_inr - min_viable_budget_inr) / span) * 30.0))
        note = (
            f"Meets min viable budget (₹{min_viable_budget_inr:,}); "
            f"recommended ₹{recommended_budget_inr:,}."
        )
    else:
        bonus = min(10.0, ((budget_inr - recommended_budget_inr) / max(1, recommended_budget_inr)) * 10.0)
        score = int(round(min(100.0, 90.0 + bonus)))
        note = f"Meets or exceeds recommended budget (₹{recommended_budget_inr:,})."

    return "assumption", score, note


def compute_supplier_availability(
    supplier_keywords: list[str],
    suppliers: list[SupplierSummary],
    founder_city_or_state: str | None,
) -> tuple[str, int | None, str, int | None]:
    """Match niche supplier_keywords against supplier.product (NOT category alone)."""
    if not suppliers:
        return (
            "unavailable",
            None,
            "No curated suppliers imported yet (public.suppliers is empty).",
            None,
        )

    cleaned_keywords = [kw.strip().lower() for kw in supplier_keywords if kw.strip()]
    if not cleaned_keywords:
        return "unavailable", None, "No supplier keywords defined for this niche.", None

    matched = [
        sup
        for sup in suppliers
        if sup.product and any(kw in sup.product.lower() for kw in cleaned_keywords)
    ]

    city_lower = (founder_city_or_state or "").strip().lower()
    local_matched = (
        [
            sup
            for sup in matched
            if sup.state and sup.state.strip().lower() in city_lower
        ]
        if city_lower
        else []
    )

    cat_count = len(matched)
    local_count = len(local_matched)
    base = min(cat_count / 5.0, 1.0) * 80.0
    local_bonus = min(local_count / 2.0, 1.0) * 20.0
    score = int(round(base + local_bonus))
    note = (
        f"{cat_count} curated supplier(s) matched niche product keywords"
        + (f" ({local_count} in your state)." if local_count > 0 else ".")
    )
    return "assumption", score, note, cat_count


def compute_confidence(ranking_signals: list[RadarSignalResult]) -> ConfidenceLevel:
    count = len(ranking_signals)
    weight_sum = sum(s.weight for s in ranking_signals)
    if count < MIN_SIGNALS_FOR_SCORE or weight_sum < MIN_WEIGHT_FOR_SCORE:
        return "none"

    external_count = sum(1 for s in ranking_signals if s.status in {"live", "cached"})
    scores = [s.score for s in ranking_signals if s.score is not None]
    spread = (max(scores) - min(scores)) if len(scores) >= 2 else 0

    if count >= 4 and weight_sum >= 75 and external_count >= 2 and spread <= 45:
        return "high"
    if (count >= 3 and weight_sum >= 50) or (count >= 2 and external_count >= 1 and weight_sum >= 45):
        return "medium"
    return "low"


def evaluate_category_radar(
    *,
    category: RadarCategory,
    niches: list[NicheEntry],
    budget_inr: int | None,
    city: str | None,
    trends_result: TrendsFetchResult,
    suppliers: list[SupplierSummary],
    competition_provider: CompetitionGapProvider | None = None,
) -> RadarRunResponse:
    comp_provider = competition_provider or UnavailableCompetitionGapProvider()

    if not niches:
        return RadarRunResponse(
            category=category,
            budget_inr=budget_inr,
            city=city,
            comparability_note=COMPARABILITY_NOTE,
            disclaimer=RADAR_DISCLAIMER,
            trends_fetched_at=trends_result.fetched_at,
            trends_source_status=trends_result.status,  # type: ignore[arg-type]
            trends_stale=trends_result.stale,
            empty_reason=f"No team-curated niches found for category '{category}' in apps/api/data/niches.json.",
        )

    per_niche_signals: list[dict[RadarSignalKey, RadarSignalResult]] = []

    for niche in niches:
        signals_map: dict[RadarSignalKey, RadarSignalResult] = {}

        # 1. Search interest (25) — shared-scale SerpApi Trends
        kw_norm = niche.trends_keyword.strip().lower()
        t_data = trends_result.by_keyword.get(kw_norm)
        if t_data is not None and trends_result.status in {"live", "cached"}:
            signals_map["search_interest"] = RadarSignalResult(
                key="search_interest",
                label=SIGNAL_LABELS["search_interest"],
                weight=SIGNAL_WEIGHTS["search_interest"],
                status=trends_result.status,  # type: ignore[arg-type]
                score=t_data.score,
                fetched_at=trends_result.fetched_at,
                stale=trends_result.stale,
                note=trends_result.note,
            )
        else:
            signals_map["search_interest"] = RadarSignalResult(
                key="search_interest",
                label=SIGNAL_LABELS["search_interest"],
                weight=SIGNAL_WEIGHTS["search_interest"],
                status="unavailable",
                score=None,
                fetched_at=trends_result.fetched_at,
                stale=trends_result.stale,
                note=trends_result.note,
            )

        # 2. Competition gap (25) — stubbed interface (no Places/OSM calls)
        comp_status, comp_score, comp_note = comp_provider.get_score(niche.title, city or "")
        signals_map["competition_gap"] = RadarSignalResult(
            key="competition_gap",
            label=SIGNAL_LABELS["competition_gap"],
            weight=SIGNAL_WEIGHTS["competition_gap"],
            status=comp_status,  # type: ignore[arg-type]
            score=comp_score,
            note=comp_note,
        )

        # 3. Budget fit (20)
        bf_status, bf_score, bf_note = compute_budget_fit(
            budget_inr, niche.min_viable_budget_inr, niche.recommended_budget_inr
        )
        signals_map["budget_fit"] = RadarSignalResult(
            key="budget_fit",
            label=SIGNAL_LABELS["budget_fit"],
            weight=SIGNAL_WEIGHTS["budget_fit"],
            status=bf_status,  # type: ignore[arg-type]
            score=bf_score,
            note=bf_note,
        )

        # 4. Supplier availability (15) — matches supplier_keywords against supplier.product
        sa_status, sa_score, sa_note, sa_count = compute_supplier_availability(
            niche.supplier_keywords, suppliers, city
        )
        signals_map["supplier_availability"] = RadarSignalResult(
            key="supplier_availability",
            label=SIGNAL_LABELS["supplier_availability"],
            weight=SIGNAL_WEIGHTS["supplier_availability"],
            status=sa_status,  # type: ignore[arg-type]
            score=sa_score,
            note=sa_note,
            matched_suppliers_count=sa_count,
        )

        # 5. Price headroom (10) — unavailable (no compliant free API)
        signals_map["price_headroom"] = RadarSignalResult(
            key="price_headroom",
            label=SIGNAL_LABELS["price_headroom"],
            weight=SIGNAL_WEIGHTS["price_headroom"],
            status="unavailable",
            score=None,
            note="No compliant free API for Indian D2C retail pricing.",
        )

        # 6. Social buzz (5) — unavailable (no compliant free API)
        signals_map["social_buzz"] = RadarSignalResult(
            key="social_buzz",
            label=SIGNAL_LABELS["social_buzz"],
            weight=SIGNAL_WEIGHTS["social_buzz"],
            status="unavailable",
            score=None,
            note="No compliant free API for D2C social buzz.",
        )

        per_niche_signals.append(signals_map)

    # Fair ranking rule (PROMPT 8B #3): only signals available for ALL niches enter ranking.
    ordered_keys: list[RadarSignalKey] = list(SIGNAL_WEIGHTS.keys())
    ranking_keys: list[RadarSignalKey] = [
        key
        for key in ordered_keys
        if all(
            smap[key].status != "unavailable" and smap[key].score is not None
            for smap in per_niche_signals
        )
    ]
    ranking_weight_sum = sum(SIGNAL_WEIGHTS[k] for k in ranking_keys)
    score_available = (
        len(ranking_keys) >= MIN_SIGNALS_FOR_SCORE and ranking_weight_sum >= MIN_WEIGHT_FOR_SCORE
    )
    score_unavailable_reason: str | None = None
    if not score_available:
        score_unavailable_reason = (
            f"Score unavailable — need at least {MIN_SIGNALS_FOR_SCORE} common signals and "
            f"{MIN_WEIGHT_FOR_SCORE}% weight across all niches "
            f"(currently {len(ranking_keys)} common signal(s), {ranking_weight_sum}% weight)."
        )

    evaluated_niches: list[NicheRadarResult] = []
    for niche, smap in zip(niches, per_niche_signals, strict=True):
        annotated_signals: list[RadarSignalResult] = []
        ranking_signals_for_niche: list[RadarSignalResult] = []

        for key in ordered_keys:
            sig = smap[key]
            in_ranking = score_available and key in ranking_keys
            if sig.status != "unavailable" and key not in ranking_keys:
                extra_note = (
                    f"{sig.note} Shown for context — excluded from ranking "
                    "(not available for every niche)."
                )
            else:
                extra_note = sig.note
            annotated = sig.model_copy(update={"included_in_ranking": in_ranking, "note": extra_note})
            annotated_signals.append(annotated)
            if in_ranking:
                ranking_signals_for_niche.append(annotated)

        if score_available:
            weighted_sum = sum(
                (s.score or 0) * s.weight for s in ranking_signals_for_niche
            )
            opp_score: int | None = int(round(weighted_sum / ranking_weight_sum))
            confidence = compute_confidence(ranking_signals_for_niche)
        else:
            opp_score = None
            confidence = "none"

        evaluated_niches.append(
            NicheRadarResult(
                slug=niche.slug,
                title=niche.title,
                category=niche.category,
                trends_keyword=niche.trends_keyword,
                supplier_keywords=niche.supplier_keywords,
                min_viable_budget_inr=niche.min_viable_budget_inr,
                recommended_budget_inr=niche.recommended_budget_inr,
                rationale=niche.rationale,
                risks=niche.risks,
                validation_steps=niche.validation_steps,
                opportunity_score=opp_score,
                confidence=confidence,
                ranking_weight_coverage_pct=ranking_weight_sum,
                signals=annotated_signals,
            )
        )

    if score_available:
        evaluated_niches.sort(
            key=lambda n: (-(n.opportunity_score or 0), n.title.lower())
        )
        for idx, item in enumerate(evaluated_niches, start=1):
            item.rank = idx

    return RadarRunResponse(
        category=category,
        budget_inr=budget_inr,
        city=city,
        comparability_note=COMPARABILITY_NOTE,
        disclaimer=RADAR_DISCLAIMER,
        trends_fetched_at=trends_result.fetched_at,
        trends_source_status=trends_result.status,  # type: ignore[arg-type]
        trends_stale=trends_result.stale,
        ranking_signals=ranking_keys,
        ranking_weight_coverage_pct=ranking_weight_sum,
        score_available=score_available,
        score_unavailable_reason=score_unavailable_reason,
        niches=evaluated_niches,
    )


def infer_radar_category(business_type: str | None) -> RadarCategory:
    text = (business_type or "").strip().lower()
    if any(tok in text for tok in ("apparel", "clothing", "fashion", "garment", "textile", "kurti")):
        return "apparel"
    if any(tok in text for tok in ("food", "beverage", "snack", "bakery", "nutrition", "spice", "millet")):
        return "food"
    return "cosmetics"
