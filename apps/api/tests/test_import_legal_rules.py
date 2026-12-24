"""Unit tests for apps/api/scripts/import_legal_rules.py (synthetic rows in tmp_path only)."""

from __future__ import annotations

from pathlib import Path
import socket
import sys

import httpx

API_ROOT = Path(__file__).resolve().parents[1]
if str(API_ROOT) not in sys.path:
    sys.path.insert(0, str(API_ROOT))

from scripts.import_legal_rules import (  # noqa: E402
    EXPECTED_HEADERS,
    ExistingRuleSummary,
    check_links,
    deterministic_rule_id,
    find_stale_db_rules,
    parse_applies_if,
    validate_csv,
)

HEADER = ",".join(EXPECTED_HEADERS)


def _write_csv(tmp_path: Path, lines: list[str], name: str = "rules.csv") -> Path:
    path = tmp_path / name
    path.write_text("\n".join(lines) + "\n", encoding="utf-8")
    return path


def test_template_csv_has_exact_headers_only() -> None:
    repo_root = Path(__file__).resolve().parents[3]
    template_path = repo_root / "data" / "legal_rules.template.csv"
    assert template_path.exists()
    content = template_path.read_text(encoding="utf-8").splitlines()
    assert len(content) == 1
    assert tuple(content[0].split(",")) == EXPECTED_HEADERS


def test_rejects_wrong_header_order_or_names(tmp_path: Path) -> None:
    bad = _write_csv(
        tmp_path,
        ["category,state,step_order,title,description,authority,official_link,applies_if,last_verified"],
    )
    report = validate_csv(bad)
    assert not report.header_valid
    assert report.header_error is not None
    assert "official_url" in report.header_error


def test_accepts_valid_row_and_maps_official_url_to_official_link(tmp_path: Path) -> None:
    csv_path = _write_csv(
        tmp_path,
        [
            HEADER,
            "Cosmetics,all,1,Test Rule,Test description,Test Authority,https://example.invalid/rule,sells_online; interstate_sales,2026-12-20",
        ],
    )
    report = validate_csv(csv_path)
    assert report.header_valid
    assert report.total_rows == 1
    assert len(report.rejected) == 0
    assert len(report.accepted) == 1

    rec = report.accepted[0]
    assert rec.category == "cosmetics"
    assert rec.state == "ALL"
    assert rec.step_order == 1
    assert rec.official_link == "https://example.invalid/rule"
    assert rec.applies_if == "interstate_sales;sells_online"
    assert rec.last_verified == "2026-12-20"
    assert rec.id == deterministic_rule_id("cosmetics", "ALL", "Test Rule")


def test_rejects_missing_official_url_last_verified_and_bad_values(tmp_path: Path) -> None:
    csv_path = _write_csv(
        tmp_path,
        [
            HEADER,
            "cosmetics,ALL,1,No URL,Desc,Auth,,sells_online,2026-12-20",
            "cosmetics,ALL,2,Bad URL,Desc,Auth,ftp://example.invalid/x,sells_online,2026-12-20",
            "cosmetics,ALL,3,No Date,Desc,Auth,https://example.invalid/a,sells_online,",
            "cosmetics,ALL,4,Bad Date,Desc,Auth,https://example.invalid/b,sells_online,20-12-2026",
            "cosmetics,ALL,5,Impossible Date,Desc,Auth,https://example.invalid/c,sells_online,2026-02-30",
            "perfume,ALL,6,Bad Category,Desc,Auth,https://example.invalid/d,sells_online,2026-12-20",
            "apparel,ALL,0,Bad Step,Desc,Auth,https://example.invalid/e,sells_online,2026-12-20",
            "food,ALL,1,Bad Condition,Desc,Auth,https://example.invalid/f,revenue > 40L,2026-12-20",
            "food,ALL,2,Empty Segment,Desc,Auth,https://example.invalid/g,sells_online;;exports_goods,2026-12-20",
            "food,ALL,3,Dup Condition,Desc,Auth,https://example.invalid/h,sells_online;sells_online,2026-12-20",
        ],
    )
    report = validate_csv(csv_path)
    assert report.header_valid
    assert len(report.accepted) == 0
    assert len(report.rejected) == 10
    reasons_by_field = [(item.field, item.title) for item in report.rejected]
    assert reasons_by_field == [
        ("official_url", "No URL"),
        ("official_url", "Bad URL"),
        ("last_verified", "No Date"),
        ("last_verified", "Bad Date"),
        ("last_verified", "Impossible Date"),
        ("category", "Bad Category"),
        ("step_order", "Bad Step"),
        ("applies_if", "Bad Condition"),
        ("applies_if", "Empty Segment"),
        ("applies_if", "Dup Condition"),
    ]


def test_rejects_duplicate_category_state_title(tmp_path: Path) -> None:
    csv_path = _write_csv(
        tmp_path,
        [
            HEADER,
            "cosmetics,ALL,1,Same Title,Desc 1,Auth,https://example.invalid/1,,2026-12-20",
            "COSMETICS,all,2,same title,Desc 2,Auth,https://example.invalid/2,,2026-12-20",
            "apparel,ALL,1,Same Title,Desc 3,Auth,https://example.invalid/3,,2026-12-20",
        ],
    )
    report = validate_csv(csv_path)
    assert len(report.accepted) == 2
    assert len(report.rejected) == 1
    assert report.rejected[0].row_number == 3
    assert "Duplicate (category, state, title)" in report.rejected[0].reason


def test_deterministic_id_stable_across_step_order_and_description_edits() -> None:
    id1 = deterministic_rule_id("cosmetics", "Rajasthan", "State Registration")
    id2 = deterministic_rule_id("COSMETICS", "rajasthan", "  state registration  ")
    id3 = deterministic_rule_id("apparel", "Rajasthan", "State Registration")
    assert id1 == id2
    assert id1 != id3


def test_parse_applies_if_allows_blank_and_known_tokens_only() -> None:
    assert parse_applies_if("   ") == (None, None)
    val, err = parse_applies_if("exports_goods; has_physical_store")
    assert err is None
    assert val == "exports_goods;has_physical_store"
    bad_val, bad_err = parse_applies_if("unknown_flag")
    assert bad_val is None
    assert bad_err is not None and "unknown_flag" in bad_err


def test_find_stale_db_rules_reports_without_deleting(tmp_path: Path) -> None:
    csv_path = _write_csv(
        tmp_path,
        [
            HEADER,
            "cosmetics,ALL,1,Kept Rule,Desc,Auth,https://example.invalid/1,,2026-12-20",
        ],
    )
    report = validate_csv(csv_path)
    kept_id = report.accepted[0].id
    existing = [
        ExistingRuleSummary(
            id=kept_id,
            category="cosmetics",
            state="ALL",
            title="Kept Rule",
            step_order=1,
            official_link="https://example.invalid/1",
        ),
        ExistingRuleSummary(
            id="11111111-1111-1111-1111-111111111111",
            category="cosmetics",
            state="ALL",
            title="Old Removed Rule",
            step_order=2,
            official_link="https://example.invalid/old",
        ),
    ]
    stale = find_stale_db_rules(report.accepted, existing)
    assert len(stale) == 1
    assert stale[0].title == "Old Removed Rule"


def test_link_checker_classifies_blocked_and_timeout_as_check_manually(tmp_path: Path) -> None:
    csv_path = _write_csv(
        tmp_path,
        [
            HEADER,
            "cosmetics,ALL,1,OK Rule,Desc,Auth,https://ok.example.invalid/a,,2026-12-20",
            "cosmetics,ALL,2,Blocked Rule,Desc,Auth,https://waf.example.invalid/b,,2026-12-20",
            "cosmetics,ALL,3,Timeout Rule,Desc,Auth,https://slow.example.invalid/c,,2026-12-20",
            "cosmetics,ALL,4,Missing Rule,Desc,Auth,https://missing.example.invalid/d,,2026-12-20",
            "cosmetics,ALL,5,DNS Rule,Desc,Auth,https://nodns.example.invalid/e,,2026-12-20",
            "apparel,ALL,1,Dup OK URL,Desc,Auth,https://ok.example.invalid/a,,2026-12-20",
        ],
    )
    report = validate_csv(csv_path)

    def handler(request: httpx.Request) -> httpx.Response:
        host = request.url.host
        if host == "ok.example.invalid":
            return httpx.Response(200)
        if host == "waf.example.invalid":
            return httpx.Response(403)
        if host == "slow.example.invalid":
            raise httpx.ReadTimeout("timed out", request=request)
        if host == "missing.example.invalid":
            return httpx.Response(404)
        if host == "nodns.example.invalid":
            err = socket.gaierror(11001, "getaddrinfo failed")
            raise httpx.ConnectError("dns fail", request=request) from err
        return httpx.Response(500)

    results = check_links(report.accepted, transport=httpx.MockTransport(handler))
    # Duplicate URL checked only once.
    assert len(results) == 5
    by_host = {httpx.URL(r.url).host: r.status for r in results}
    assert by_host == {
        "ok.example.invalid": "ok",
        "waf.example.invalid": "check_manually",
        "slow.example.invalid": "check_manually",
        "missing.example.invalid": "broken",
        "nodns.example.invalid": "broken",
    }
