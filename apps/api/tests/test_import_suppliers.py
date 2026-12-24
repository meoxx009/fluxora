"""Unit tests for apps/api/scripts/import_suppliers.py (synthetic rows in tmp_path only)."""

from __future__ import annotations

from pathlib import Path
import socket
import sys

import httpx

API_ROOT = Path(__file__).resolve().parents[1]
if str(API_ROOT) not in sys.path:
    sys.path.insert(0, str(API_ROOT))

from scripts.import_suppliers import (  # noqa: E402
    EXPECTED_HEADERS,
    ExistingSupplierSummary,
    check_links,
    deterministic_supplier_id,
    find_stale_db_suppliers,
    validate_csv,
)

HEADER = ",".join(EXPECTED_HEADERS)


def _write_csv(tmp_path: Path, lines: list[str], name: str = "suppliers.csv") -> Path:
    path = tmp_path / name
    path.write_text("\n".join(lines) + "\n", encoding="utf-8")
    return path


def test_template_csv_has_exact_headers_only() -> None:
    repo_root = Path(__file__).resolve().parents[3]
    template_path = repo_root / "data" / "suppliers.template.csv"
    assert template_path.exists()
    lines = template_path.read_text(encoding="utf-8").splitlines()
    assert len(lines) == 1
    assert tuple(lines[0].split(",")) == EXPECTED_HEADERS


def test_rejects_wrong_header(tmp_path: Path) -> None:
    bad = _write_csv(
        tmp_path,
        ["name,category,state,city,product,moq,price_range,website,source_link,added_on"],
    )
    report = validate_csv(bad)
    assert not report.header_valid
    assert report.header_error is not None
    assert "source_url" in report.header_error


def test_accepts_valid_rows_maps_columns_and_preserves_blank_moq_price_as_none(
    tmp_path: Path,
) -> None:
    csv_path = _write_csv(
        tmp_path,
        [
            HEADER,
            "Synth Glass Co,Cosmetics,Rajasthan,Jaipur,Glass bottles,100 units,₹25-40/unit,https://site.example.invalid,https://source.example.invalid/a,2026-12-20",
            "Synth Cotton Mill,apparel,,Surat,Combed cotton,,,,https://source.example.invalid/b,2026-12-21",
        ],
    )
    report = validate_csv(csv_path)
    assert report.header_valid
    assert report.total_rows == 2
    assert len(report.rejected) == 0
    assert len(report.accepted) == 2

    first, second = report.accepted
    assert first.category == "cosmetics"
    assert first.source_link == "https://source.example.invalid/a"
    assert first.added_on == "2026-12-20"
    assert first.id == deterministic_supplier_id("Synth Glass Co", "cosmetics", "Jaipur")

    assert second.state is None
    assert second.moq is None
    assert second.price_range is None
    assert second.website is None


def test_rejects_missing_required_and_invalid_values(tmp_path: Path) -> None:
    csv_path = _write_csv(
        tmp_path,
        [
            HEADER,
            ",cosmetics,RJ,Jaipur,Bottles,50,,https://site.example.invalid,https://src.example.invalid,2026-12-20",
            "Bad Cat,perfume,RJ,Jaipur,Attar,50,,,https://src.example.invalid,2026-12-20",
            "No City,food,RJ,,Spices,50,,,https://src.example.invalid,2026-12-20",
            "No Product,food,RJ,Jaipur,,50,,,https://src.example.invalid,2026-12-20",
            "Bad Site,food,RJ,Jaipur,Tea,50,,not-a-url,https://src.example.invalid,2026-12-20",
            "No Source,food,RJ,Jaipur,Tea,50,,,,2026-12-20",
            "Bad Source,food,RJ,Jaipur,Tea,50,,,ftp://src.example.invalid,2026-12-20",
            "No Date,food,RJ,Jaipur,Tea,50,,,https://src.example.invalid,",
            "Bad Date,food,RJ,Jaipur,Tea,50,,,https://src.example.invalid,20-12-2026",
        ],
    )
    report = validate_csv(csv_path)
    assert len(report.accepted) == 0
    assert [(r.field, r.name) for r in report.rejected] == [
        ("name", None),
        ("category", "Bad Cat"),
        ("city", "No City"),
        ("product", "No Product"),
        ("website", "Bad Site"),
        ("source_url", "No Source"),
        ("source_url", "Bad Source"),
        ("collected_on", "No Date"),
        ("collected_on", "Bad Date"),
    ]


def test_rejects_duplicate_name_category_city(tmp_path: Path) -> None:
    csv_path = _write_csv(
        tmp_path,
        [
            HEADER,
            "Synth Pack,cosmetics,RJ,Jaipur,Bottles,,,,https://src.example.invalid/1,2026-12-20",
            "synth pack,COSMETICS,RJ,jaipur,Boxes,,,,https://src.example.invalid/2,2026-12-21",
            "Synth Pack,cosmetics,MH,Mumbai,Bottles,,,,https://src.example.invalid/3,2026-12-21",
        ],
    )
    report = validate_csv(csv_path)
    assert len(report.accepted) == 2
    assert len(report.rejected) == 1
    assert report.rejected[0].row_number == 3
    assert "Duplicate (name, category, city)" in report.rejected[0].reason


def test_deterministic_id_stable_and_stale_detection_no_delete(tmp_path: Path) -> None:
    id1 = deterministic_supplier_id("Synth Pack", "cosmetics", "Jaipur")
    id2 = deterministic_supplier_id("  synth pack ", "COSMETICS", "jaipur")
    assert id1 == id2

    csv_path = _write_csv(
        tmp_path,
        [
            HEADER,
            "Synth Pack,cosmetics,RJ,Jaipur,Bottles,,,,https://src.example.invalid/1,2026-12-20",
        ],
    )
    report = validate_csv(csv_path)
    existing = [
        ExistingSupplierSummary(
            id=report.accepted[0].id,
            name="Synth Pack",
            category="cosmetics",
            city="Jaipur",
            source_link="https://src.example.invalid/1",
        ),
        ExistingSupplierSummary(
            id="22222222-2222-2222-2222-222222222222",
            name="Removed Supplier",
            category="cosmetics",
            city="Delhi",
            source_link="https://src.example.invalid/old",
        ),
    ]
    stale = find_stale_db_suppliers(report.accepted, existing)
    assert [s.name for s in stale] == ["Removed Supplier"]


def test_link_checker_classifies_blocked_timeout_and_broken(tmp_path: Path) -> None:
    csv_path = _write_csv(
        tmp_path,
        [
            HEADER,
            "S1,cosmetics,RJ,Jaipur,Bottles,,,https://ok.example.invalid/site,https://waf.example.invalid/src,2026-12-20",
            "S2,apparel,GJ,Surat,Fabric,,,https://slow.example.invalid/site,https://missing.example.invalid/src,2026-12-20",
            "S3,food,DL,Delhi,Spices,,,,https://nodns.example.invalid/src,2026-12-20",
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
            raise httpx.ReadTimeout("timeout", request=request)
        if host == "missing.example.invalid":
            return httpx.Response(404)
        if host == "nodns.example.invalid":
            err = socket.gaierror(11001, "getaddrinfo failed")
            raise httpx.ConnectError("dns fail", request=request) from err
        return httpx.Response(500)

    results = check_links(report.accepted, transport=httpx.MockTransport(handler))
    by_host = {httpx.URL(r.url).host: r.status for r in results}
    assert by_host == {
        "waf.example.invalid": "check_manually",
        "ok.example.invalid": "ok",
        "missing.example.invalid": "broken",
        "slow.example.invalid": "check_manually",
        "nodns.example.invalid": "broken",
    }
