"""Tests for backend operating duration normalization & stage_profile validation."""

from __future__ import annotations

import pytest

from core.business_foundation import normalize_duration_months, validate_stage_profile_payload


def test_normalize_duration_months_conversions() -> None:
    assert normalize_duration_months(3, "months") == 3
    assert normalize_duration_months(6, "months") == 6
    assert normalize_duration_months(12, "months") == 12
    assert normalize_duration_months(2, "years") == 24
    assert normalize_duration_months(1.5, "years") == 18

    for bad_val, unit in [(0, "months"), (-3, "months"), (601, "months"), (51, "years")]:
        with pytest.raises(ValueError):
            normalize_duration_months(bad_val, unit)


def test_validate_stage_profile_payload_all_three_stages() -> None:
    assert validate_stage_profile_payload("idea", {}) == {}

    planning = validate_stage_profile_payload(
        "planning",
        {"launch_timeline_months": 4, "investment_readiness": "partial"},
    )
    assert planning == {"launch_timeline_months": 4, "investment_readiness": "partial"}

    with pytest.raises(ValueError):
        validate_stage_profile_payload("planning", {"launch_timeline_months": 0})

    # Ongoing requires duration, does NOT require unknown historical metrics.
    ongoing_min = validate_stage_profile_payload("ongoing", {"business_duration_months": 24})
    assert ongoing_min == {"business_duration_months": 24}

    ongoing_full = validate_stage_profile_payload(
        "ongoing",
        {
            "business_duration_months": 12,
            "current_monthly_revenue_inr": 150000,
            "current_monthly_costs_inr": 110000,
            "active_customers": 60,
        },
    )
    assert ongoing_full["active_customers"] == 60

    with pytest.raises(ValueError):
        validate_stage_profile_payload("ongoing", {})

    with pytest.raises(ValueError):
        validate_stage_profile_payload(
            "ongoing", {"business_duration_months": 6, "current_monthly_revenue_inr": -100}
        )
