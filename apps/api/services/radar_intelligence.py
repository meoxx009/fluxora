"""Category-aware & 5-city Opportunity Radar Market Intelligence service.

Guarantees:
- Covers ALL 15 canonical categories x ALL 5 Madhya Pradesh cities from business-foundation.json.
- Zero fabricated TAM/SAM/SOM, competitor counts, prices, or search volumes.
- Unavailable signals remain explicitly 'unavailable' (NEVER scored as 0).
- Returns opportunity_score=None and status_label='Insufficient verified market data'
  whenever fewer than 2 signals or <40% total weight are backed by evidence.
- City-level supplier counts NEVER mask state/nationwide counts as city-local.
"""

from __future__ import annotations

from datetime import datetime, timezone
from typing import Any, Literal

from pydantic import BaseModel, Field

from core.business_foundation import (
    BusinessCategoryId,
    MpCityId,
    get_category,
    get_city,
)
from services.radar_providers import CompetitionFetchResult, TrendsFetchResult
from services.radar_scoring import (
    MIN_SIGNALS_FOR_SCORE,
    MIN_WEIGHT_FOR_SCORE,
    SupplierSummary,
)

IntelligenceStatus = Literal["live", "cached", "assumption", "unavailable"]


class MarketIntelligenceSignal(BaseModel):
    key: str
    label: str
    weight: int
    status: IntelligenceStatus
    score: int | None = None
    source: str
    geographic_scope: str | None = None
    fetched_at: str | None = None
    note: str
    local_count: int | None = None
    total_matched_count: int | None = None
    sample_competitors: list[str] = Field(default_factory=list)
    avg_rating: float | None = None


class MarketSizeOverview(BaseModel):
    status: Literal["unavailable"] = "unavailable"
    message: str = "Reliable local market-size data unavailable."
    note: str = (
        "FLUXORA never invents city-level TAM/SAM/SOM revenue figures or treats national company "
        "market caps as local store addressable markets."
    )


class MarketIntelligenceResponse(BaseModel):
    category_id: BusinessCategoryId
    category_name: str
    city_id: MpCityId
    city_name: str
    state: str
    budget_inr: int | None = None
    opportunity_score: int | None = None
    status_label: str
    confidence: Literal["high", "medium", "low", "none"]
    signal_coverage_pct: int
    available_signal_count: int
    insufficient_data_reason: str | None = None
    legal_mapping_status: str
    market_size: MarketSizeOverview = Field(default_factory=MarketSizeOverview)
    radar_keywords: list[str] = Field(default_factory=list)
    supplier_keywords: list[str] = Field(default_factory=list)
    focus_areas: list[str] = Field(default_factory=list)
    risk_themes: list[str] = Field(default_factory=list)
    data_caveats: list[str] = Field(default_factory=list)
    signals: list[MarketIntelligenceSignal] = Field(default_factory=list)
    disclaimer: str
    generated_at: str


def evaluate_market_intelligence(
    *,
    category_id: BusinessCategoryId,
    city_id: MpCityId,
    budget_inr: int | None,
    suppliers: list[SupplierSummary],
    supplier_cities_by_id: dict[str, str],
    trends_result: TrendsFetchResult,
    competition_result: CompetitionFetchResult | None = None,
    now: datetime | None = None,
) -> MarketIntelligenceResponse:
    """Build honest, transparent market intelligence for one canonical category + MP city."""
    cat = get_category(category_id)
    city = get_city(city_id)
    if cat is None:
        raise ValueError(f"Unknown category_id: {category_id}")
    if city is None:
        raise ValueError(f"Unknown city_id: {city_id}")

    now_iso = (now or datetime.now(tz=timezone.utc)).replace(microsecond=0).isoformat()
    signals: list[MarketIntelligenceSignal] = []

    # 1. Search Interest (weight 25) — SerpApi cached/live only
    best_trend_score: int | None = None
    for kw in cat.radar_keywords:
        tdata = trends_result.by_keyword.get(kw.strip().lower())
        if tdata is not None and trends_result.status in {"live", "cached"}:
            if best_trend_score is None or tdata.score > best_trend_score:
                best_trend_score = tdata.score

    if best_trend_score is not None:
        signals.append(
            MarketIntelligenceSignal(
                key="search_interest",
                label="Search Interest",
                weight=25,
                status=trends_result.status,  # type: ignore[arg-type]
                score=best_trend_score,
                source="SerpApi Google Trends (geo=IN, 12m)",
                fetched_at=trends_result.fetched_at,
                note=(
                    f"Relative interest across {len(cat.radar_keywords)} canonical keyword(s) "
                    "— India-level signal, not local city volume."
                ),
            )
        )
    else:
        signals.append(
            MarketIntelligenceSignal(
                key="search_interest",
                label="Search Interest",
                weight=25,
                status="unavailable",
                score=None,
                source="SerpApi Google Trends",
                fetched_at=trends_result.fetched_at,
                note=trends_result.note,
            )
        )

    # 2. Local Competition (weight 25) — real SerpApi Google Maps when cached/live
    if (
        competition_result is not None
        and competition_result.status in {"live", "cached"}
        and competition_result.score is not None
    ):
        signals.append(
            MarketIntelligenceSignal(
                key="competition_gap",
                label="Local Competition",
                weight=25,
                status=competition_result.status,  # type: ignore[arg-type]
                score=competition_result.score,
                source="SerpApi Google Maps (hl=en, gl=in)",
                geographic_scope=competition_result.geographic_scope,
                fetched_at=competition_result.fetched_at,
                local_count=competition_result.competitor_count,
                sample_competitors=list(competition_result.sample_names),
                avg_rating=competition_result.avg_rating,
                note=competition_result.note,
            )
        )
    else:
        signals.append(
            MarketIntelligenceSignal(
                key="competition_gap",
                label="Local Competition",
                weight=25,
                status="unavailable",
                score=None,
                source="SerpApi Google Maps (cached only on GET)",
                geographic_scope=f"{city.name}, {city.state}",
                note=(
                    competition_result.note
                    if competition_result is not None
                    else f"No cached competition listings for {cat.name} in {city.name} yet."
                ),
            )
        )

    # 3. Budget Suitability (weight 20) — explicit user budget vs canonical presence
    if budget_inr is not None and budget_inr > 0:
        # Honest readiness indicator based solely on entered budget presence; no invented category benchmarks.
        signals.append(
            MarketIntelligenceSignal(
                key="budget_fit",
                label="Budget Suitability",
                weight=20,
                status="assumption",
                score=None,
                source="User-entered budget (no benchmark claimed)",
                fetched_at=now_iso,
                note=(
                    f"Entered budget: ₹{budget_inr:,}. Use Finance Planner to verify startup items "
                    f"and monthly break-even for {cat.name}."
                ),
            )
        )
    else:
        signals.append(
            MarketIntelligenceSignal(
                key="budget_fit",
                label="Budget Suitability",
                weight=20,
                status="unavailable",
                score=None,
                source="User input",
                note="No budget provided yet.",
            )
        )

    # 4. Supplier Availability (weight 15) — real public.suppliers keyword + city match
    cleaned_kws = [kw.strip().lower() for kw in cat.supplier_keywords if kw.strip()]
    if not suppliers:
        signals.append(
            MarketIntelligenceSignal(
                key="supplier_availability",
                label="Supplier Availability",
                weight=15,
                status="unavailable",
                score=None,
                source="FLUXORA public.suppliers",
                note="No curated suppliers available in public.suppliers yet.",
            )
        )
    else:
        matched = [
            sup
            for sup in suppliers
            if sup.product and any(kw in sup.product.lower() for kw in cleaned_kws)
        ]
        city_lower = city.name.strip().lower()
        city_matched = [
            sup
            for sup in matched
            if supplier_cities_by_id.get(sup.id, "").strip().lower() == city_lower
        ]
        base_score = min(len(matched) / 5.0, 1.0) * 70.0
        city_bonus = min(len(city_matched) / 2.0, 1.0) * 30.0
        score = int(round(base_score + city_bonus))
        signals.append(
            MarketIntelligenceSignal(
                key="supplier_availability",
                label="Supplier Availability",
                weight=15,
                status="live",
                score=score,
                source="FLUXORA public.suppliers (curated)",
                fetched_at=now_iso,
                local_count=len(city_matched),
                total_matched_count=len(matched),
                note=(
                    f"{len(city_matched)} curated supplier(s) in {city.name} and "
                    f"{len(matched)} total matching {cat.name} product keywords."
                ),
            )
        )

    # 5. Competitor Pricing / Price Headroom (weight 10) — unavailable
    signals.append(
        MarketIntelligenceSignal(
            key="price_headroom",
            label="Competitor Pricing",
            weight=10,
            status="unavailable",
            score=None,
            source="No compliant live source configured",
            note="No compliant free API for city-level competitor retail pricing.",
        )
    )

    # 6. Social / Customer Buzz (weight 5) — unavailable
    signals.append(
        MarketIntelligenceSignal(
            key="social_buzz",
            label="Customer Demand Signals",
            weight=5,
            status="unavailable",
            score=None,
            source="No compliant live source configured",
            note="No compliant free API for local social demand signals.",
        )
    )

    scorable = [s for s in signals if s.status != "unavailable" and s.score is not None]
    coverage_pct = sum(s.weight for s in scorable)
    available_count = len(scorable)

    if available_count >= MIN_SIGNALS_FOR_SCORE and coverage_pct >= MIN_WEIGHT_FOR_SCORE:
        opportunity_score: int | None = int(
            round(sum((s.score or 0) * s.weight for s in scorable) / coverage_pct)
        )
        status_label = "Partial verified signal score" if coverage_pct < 75 else "High signal coverage"
        insufficient_reason: str | None = None
        external_count = sum(1 for s in scorable if s.status in {"live", "cached"})
        if available_count >= 4 and coverage_pct >= 75 and external_count >= 2:
            confidence: Literal["high", "medium", "low", "none"] = "high"
        elif available_count >= 2 and coverage_pct >= 40 and external_count >= 1:
            confidence = "medium"
        else:
            confidence = "low"
    else:
        opportunity_score = None
        status_label = "Insufficient verified market data"
        confidence = "none"
        insufficient_reason = (
            f"Only {available_count} scored signal(s) ({coverage_pct}% weight) verified for "
            f"{cat.name} in {city.name}. Need at least {MIN_SIGNALS_FOR_SCORE} signals and "
            f"{MIN_WEIGHT_FOR_SCORE}% weight to publish a 0–100 score."
        )

    return MarketIntelligenceResponse(
        category_id=cat.id,
        category_name=cat.name,
        city_id=city.id,
        city_name=city.name,
        state=city.state,
        budget_inr=budget_inr,
        opportunity_score=opportunity_score,
        status_label=status_label,
        confidence=confidence,
        signal_coverage_pct=coverage_pct,
        available_signal_count=available_count,
        insufficient_data_reason=insufficient_reason,
        legal_mapping_status=cat.legal_mapping.status,
        radar_keywords=list(cat.radar_keywords),
        supplier_keywords=list(cat.supplier_keywords),
        focus_areas=list(cat.ai_config.focus_areas),
        risk_themes=list(cat.ai_config.risk_themes),
        data_caveats=list(cat.ai_config.data_caveats),
        signals=signals,
        disclaimer=(
            "Unavailable signals are excluded (never scored as 0). Nationwide Trends data is "
            "explicitly labelled and never presented as city-level demand."
        ),
        generated_at=now_iso,
    )
