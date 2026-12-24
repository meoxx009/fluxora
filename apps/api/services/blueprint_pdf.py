"""ReportLab PDF generator for FLUXORA Business Blueprint.

Uses bundled NotoSans-Regular.ttf / NotoSans-Bold.ttf (SIL OFL) so the INR
rupee symbol (₹, U+20B9) renders identically on Windows and Linux CI.
Reads SAVED snapshot values only — zero formula recomputation.
All text cells wrap cleanly via Paragraph(..., wordWrap='LTR') with splitLongWords.
"""

from __future__ import annotations

from io import BytesIO
from pathlib import Path
from typing import Any
from xml.sax.saxutils import escape

from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import mm
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.platypus import (
    HRFlowable,
    Paragraph,
    SimpleDocTemplate,
    Spacer,
    Table,
    TableStyle,
)

from schemas.blueprint import BlueprintSnapshot
from services.blueprint_data import format_inr

FONTS_DIR = Path(__file__).resolve().parents[1] / "assets" / "fonts"
FONT_REGULAR = "FluxoraNoto"
FONT_BOLD = "FluxoraNotoBold"

# FLUXORA brand palette (matches globals.css tokens)
COL_INK = colors.HexColor("#222222")
COL_MUTED = colors.HexColor("#5C5A54")
COL_LINEN = colors.HexColor("#FAF8F3")
COL_COTTON = colors.HexColor("#F2ECDF")
COL_POWDER = colors.HexColor("#A8C9C8")
COL_ICE = colors.HexColor("#DDE3E8")
COL_WARN_BG = colors.HexColor("#F2ECDF")
COL_WARN_BORDER = colors.HexColor("#B7791F")

_FONTS_REGISTERED = False


def _ensure_fonts() -> None:
    global _FONTS_REGISTERED
    if _FONTS_REGISTERED:
        return
    reg_path = FONTS_DIR / "NotoSans-Regular.ttf"
    bold_path = FONTS_DIR / "NotoSans-Bold.ttf"
    pdfmetrics.registerFont(TTFont(FONT_REGULAR, str(reg_path)))
    pdfmetrics.registerFont(TTFont(FONT_BOLD, str(bold_path)))
    pdfmetrics.registerFontFamily(FONT_REGULAR, normal=FONT_REGULAR, bold=FONT_BOLD)
    _FONTS_REGISTERED = True


def _p(text: Any, style: ParagraphStyle) -> Paragraph:
    safe = escape(str(text if text is not None else "—"))
    safe = safe.replace("\n", "<br/>")
    return Paragraph(safe, style)


def _kv_table(
    rows: list[tuple[str, str]],
    doc_width: float,
    key_style: ParagraphStyle,
    val_style: ParagraphStyle,
) -> Table:
    data = [[_p(k, key_style), _p(v, val_style)] for k, v in rows]
    tbl = Table(data, colWidths=[doc_width * 0.38, doc_width * 0.62], repeatRows=0)
    tbl.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, -1), colors.white),
                ("ROWBACKGROUNDS", (0, 0), (-1, -1), [colors.white, COL_LINEN]),
                ("GRID", (0, 0), (-1, -1), 0.5, COL_ICE),
                ("VALIGN", (0, 0), (-1, -1), "TOP"),
                ("LEFTPADDING", (0, 0), (-1, -1), 7),
                ("RIGHTPADDING", (0, 0), (-1, -1), 7),
                ("TOPPADDING", (0, 0), (-1, -1), 5),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 5),
            ]
        )
    )
    return tbl


def _pct(val: Any) -> str:
    if not isinstance(val, (int, float)):
        return "—"
    return f"{round(float(val) * 100, 1)}%"


def _whole_pct(val: Any) -> str:
    """Decision 14: probability displayed as whole % (e.g. 100%, 17%)."""
    if not isinstance(val, (int, float)):
        return "—"
    return f"{round(float(val) * 100)}%"


def render_blueprint_pdf(snapshot: BlueprintSnapshot) -> bytes:
    """Render a complete, unclipped Business Blueprint PDF from a saved snapshot."""
    _ensure_fonts()

    buf = BytesIO()
    doc = SimpleDocTemplate(
        buf,
        pagesize=A4,
        leftMargin=16 * mm,
        rightMargin=16 * mm,
        topMargin=16 * mm,
        bottomMargin=18 * mm,
        title=f"FLUXORA Blueprint - {snapshot.idea.title}",
        author="FLUXORA",
    )

    styles = getSampleStyleSheet()
    s_kicker = ParagraphStyle(
        "Kicker", parent=styles["Normal"], fontName=FONT_BOLD, fontSize=8, textColor=COL_MUTED, spaceAfter=2
    )
    s_title = ParagraphStyle(
        "Title", parent=styles["Normal"], fontName=FONT_BOLD, fontSize=20, leading=24, textColor=COL_INK, spaceAfter=4
    )
    s_h2 = ParagraphStyle(
        "H2",
        parent=styles["Normal"],
        fontName=FONT_BOLD,
        fontSize=12.5,
        leading=16,
        textColor=COL_INK,
        spaceBefore=12,
        spaceAfter=5,
        keepWithNext=True,
    )
    s_body = ParagraphStyle(
        "Body", parent=styles["Normal"], fontName=FONT_REGULAR, fontSize=9.2, leading=13, textColor=COL_INK, splitLongWords=True
    )
    s_muted = ParagraphStyle(
        "Muted", parent=styles["Normal"], fontName=FONT_REGULAR, fontSize=8.3, leading=11.5, textColor=COL_MUTED, splitLongWords=True
    )
    s_key = ParagraphStyle(
        "Key", parent=styles["Normal"], fontName=FONT_BOLD, fontSize=8.5, leading=11.5, textColor=COL_INK, splitLongWords=True
    )
    s_val = ParagraphStyle(
        "Val", parent=styles["Normal"], fontName=FONT_REGULAR, fontSize=8.5, leading=11.5, textColor=COL_INK, splitLongWords=True
    )
    s_th = ParagraphStyle(
        "TH", parent=styles["Normal"], fontName=FONT_BOLD, fontSize=8.2, leading=11, textColor=COL_LINEN, splitLongWords=True
    )
    s_warn = ParagraphStyle(
        "Warn", parent=styles["Normal"], fontName=FONT_BOLD, fontSize=8.6, leading=12, textColor=COL_INK, splitLongWords=True
    )

    story: list[Any] = []
    w = doc.width

    # Header
    story.append(_p("FLUXORA  ·  SIMULATE BEFORE YOU INVEST", s_kicker))
    story.append(_p(f"Business Blueprint: {snapshot.idea.title}", s_title))
    story.append(
        _p(
            f"Generated {snapshot.generated_at[:19].replace('T', ' ')} UTC  ·  Built strictly from saved workspace results (zero backend recomputation).",
            s_muted,
        )
    )
    story.append(Spacer(1, 5))
    story.append(HRFlowable(width="100%", thickness=1, color=COL_ICE, spaceAfter=8))

    # 1. Idea Summary
    story.append(_p("1. Idea Summary", s_h2))
    story.append(
        _kv_table(
            [
                ("Idea name", snapshot.idea.title),
                ("Business type", snapshot.idea.business_type),
                ("City", snapshot.idea.city),
                ("Initial budget", format_inr(snapshot.idea.budget_inr)),
            ],
            w,
            s_key,
            s_val,
        )
    )

    # 2. Plain-language Summary (Gemini or template fallback)
    if snapshot.explanation is not None:
        story.append(_p("2. Plain-language Summary", s_h2))
        summary_box = Table(
            [
                [_p(snapshot.explanation.label, s_key)],
                [_p(snapshot.explanation.text, s_body)],
            ],
            colWidths=[w],
        )
        summary_box.setStyle(
            TableStyle(
                [
                    ("BACKGROUND", (0, 0), (-1, -1), COL_COTTON),
                    ("BOX", (0, 0), (-1, -1), 0.75, COL_ICE),
                    ("LEFTPADDING", (0, 0), (-1, -1), 8),
                    ("RIGHTPADDING", (0, 0), (-1, -1), 8),
                    ("TOPPADDING", (0, 0), (-1, -1), 6),
                    ("BOTTOMPADDING", (0, 0), (-1, -1), 6),
                ]
            )
        )
        story.append(summary_box)

    # 3. Finance Planner
    story.append(_p("3. Finance Planner (Saved)", s_h2))
    if not snapshot.finance.done or not snapshot.finance.inputs:
        story.append(_p("Not done yet", s_muted))
    else:
        fin_in = snapshot.finance.inputs
        fin_out = snapshot.finance.outputs or {}
        fin_rows: list[tuple[str, str]] = [
            ("Saved on", (snapshot.finance.updated_at or "—")[:19].replace("T", " ")),
            ("Selling price / unit", format_inr(fin_in.get("sellingPriceP"))),
            ("Landed unit cost", format_inr(fin_in.get("unitCostC"))),
            ("Payment fee %", _pct(fin_in.get("feePct"))),
            ("Return rate", _pct(fin_in.get("returnRate"))),
            ("Monthly fixed costs", format_inr(fin_in.get("fixedCostsF"))),
            ("Monthly ad spend", format_inr(fin_in.get("adSpendA"))),
        ]
        if fin_out:
            be = fin_out.get("breakEvenOrders")
            payback = fin_out.get("paybackMonths")
            fin_rows.extend(
                [
                    ("Contribution margin / unit", format_inr(fin_out.get("contributionMargin"))),
                    ("Contribution margin %", _pct(fin_out.get("contributionMarginPct"))),
                    ("Expected monthly orders (orders0)", str(round(float(fin_out["orders0"]), 1)) if isinstance(fin_out.get("orders0"), (int, float)) else "—"),
                    ("Monthly profit / loss", format_inr(fin_out.get("monthlyProfit"))),
                    ("Break-even orders", str(be) if be is not None else "Not viable"),
                    ("Initial investment (I)", format_inr(fin_out.get("initialInvestmentI"))),
                    ("Payback (months)", f"{round(float(payback), 1)} months" if isinstance(payback, (int, float)) else "Not reached at this setup"),
                ]
            )
        story.append(_kv_table(fin_rows, w, s_key, s_val))

    # 4. Decision Simulator
    story.append(_p("4. Decision Simulator (Saved)", s_h2))
    if not snapshot.simulation.done or not snapshot.simulation.latest:
        story.append(_p("Not done yet", s_muted))
    else:
        if snapshot.simulation.out_of_date:
            warn_box = Table(
                [[_p(snapshot.simulation.out_of_date_note or "Simulation is out of date.", s_warn)]],
                colWidths=[w],
            )
            warn_box.setStyle(
                TableStyle(
                    [
                        ("BACKGROUND", (0, 0), (-1, -1), COL_WARN_BG),
                        ("BOX", (0, 0), (-1, -1), 1, COL_WARN_BORDER),
                        ("LEFTPADDING", (0, 0), (-1, -1), 8),
                        ("RIGHTPADDING", (0, 0), (-1, -1), 8),
                        ("TOPPADDING", (0, 0), (-1, -1), 6),
                        ("BOTTOMPADDING", (0, 0), (-1, -1), 6),
                    ]
                )
            )
            story.append(warn_box)
            story.append(Spacer(1, 5))

        sim = snapshot.simulation.latest
        res = sim.result
        story.append(
            _kv_table(
                [
                    ("Scenario name", sim.name),
                    ("Saved on", (sim.created_at or "—")[:19].replace("T", " ")),
                    ("Worst* (P10)", format_inr(res.get("p10Profit"))),
                    ("Likely (P50)", format_inr(res.get("p50Profit"))),
                    ("Best* (P90)", format_inr(res.get("p90Profit"))),
                    ("Chance of profit > 0", _whole_pct(res.get("probProfitPositive"))),
                    ("Seed / runs", f"{res.get('seed', '—')} / {res.get('runs', '—')}"),
                ],
                w,
                s_key,
                s_val,
            )
        )
        story.append(
            _p("*Worst/Best = 10th/90th percentile estimates, not absolute extremes.", s_muted)
        )

    # 5. Opportunity Radar
    story.append(_p("5. Opportunity Radar (Saved)", s_h2))
    if not snapshot.radar.done or not snapshot.radar.results:
        story.append(_p("Not done yet", s_muted))
    else:
        r_data = snapshot.radar.results
        niches = r_data.get("niches") or []
        story.append(
            _p(
                f"Category: {r_data.get('category', '—')}  ·  Saved: {(snapshot.radar.created_at or '—')[:19].replace('T', ' ')}  ·  Trends fetched: {str(r_data.get('trends_fetched_at') or '—')[:10]}",
                s_muted,
            )
        )
        if not niches:
            story.append(_p(r_data.get("empty_reason") or "Not done yet", s_muted))
        else:
            header = [_p("Rank", s_th), _p("Niche", s_th), _p("Score", s_th), _p("Confidence", s_th), _p("Rationale", s_th)]
            tdata = [header]
            for n in niches:
                tdata.append(
                    [
                        _p(f"#{n['rank']}" if n.get("rank") is not None else "—", s_val),
                        _p(n.get("title", "—"), s_key),
                        _p(f"{n['opportunity_score']}/100" if n.get("opportunity_score") is not None else "—", s_val),
                        _p(n.get("confidence", "none"), s_val),
                        _p(n.get("rationale", "—"), s_val),
                    ]
                )
            rtbl = Table(tdata, colWidths=[w * 0.08, w * 0.24, w * 0.12, w * 0.14, w * 0.42], repeatRows=1)
            rtbl.setStyle(
                TableStyle(
                    [
                        ("BACKGROUND", (0, 0), (-1, 0), COL_INK),
                        ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, COL_LINEN]),
                        ("GRID", (0, 0), (-1, -1), 0.5, COL_ICE),
                        ("VALIGN", (0, 0), (-1, -1), "TOP"),
                        ("LEFTPADDING", (0, 0), (-1, -1), 5),
                        ("RIGHTPADDING", (0, 0), (-1, -1), 5),
                        ("TOPPADDING", (0, 0), (-1, -1), 4),
                        ("BOTTOMPADDING", (0, 0), (-1, -1), 4),
                    ]
                )
            )
            story.append(rtbl)

    # 6. Legal & Compliance
    story.append(_p("6. Legal & Compliance Checklist Status", s_h2))
    story.append(_p("Guidance, not legal advice. Confirm with a CA or lawyer.", s_muted))
    if not snapshot.legal.done:
        story.append(_p(snapshot.legal.note or "Not done yet", s_muted))
    else:
        story.append(
            _p(
                f"Saved ticks: {snapshot.legal.rules_done}/{snapshot.legal.rules_total}  ·  Conditions answered: {len(snapshot.legal.condition_answers)}",
                s_val,
            )
        )
        if snapshot.legal.rules:
            header = [_p("Status", s_th), _p("Rule", s_th), _p("Authority", s_th), _p("Official link", s_th), _p("Verified", s_th)]
            ldata = [header]
            for item in snapshot.legal.rules:
                ldata.append(
                    [
                        _p("Done" if item.done else "Pending", s_key),
                        _p(item.title, s_val),
                        _p(item.authority, s_val),
                        _p(item.official_link, s_val),
                        _p(item.last_verified, s_val),
                    ]
                )
            ltbl = Table(tdata := ldata, colWidths=[w * 0.11, w * 0.28, w * 0.18, w * 0.30, w * 0.13], repeatRows=1)
            ltbl.setStyle(
                TableStyle(
                    [
                        ("BACKGROUND", (0, 0), (-1, 0), COL_INK),
                        ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, COL_LINEN]),
                        ("GRID", (0, 0), (-1, -1), 0.5, COL_ICE),
                        ("VALIGN", (0, 0), (-1, -1), "TOP"),
                        ("LEFTPADDING", (0, 0), (-1, -1), 5),
                        ("RIGHTPADDING", (0, 0), (-1, -1), 5),
                        ("TOPPADDING", (0, 0), (-1, -1), 4),
                        ("BOTTOMPADDING", (0, 0), (-1, -1), 4),
                    ]
                )
            )
            story.append(Spacer(1, 3))
            story.append(ltbl)
        elif snapshot.legal.note:
            story.append(_p(snapshot.legal.note, s_muted))

    # 7. Shortlisted Suppliers
    story.append(_p("7. Shortlisted Suppliers", s_h2))
    story.append(_p("Curated from public sources. Not a quality guarantee.", s_muted))
    if not snapshot.suppliers.done:
        story.append(_p(snapshot.suppliers.note or "Not done yet", s_muted))
    else:
        header = [_p("Supplier", s_th), _p("Product", s_th), _p("MOQ / Price", s_th), _p("Source link", s_th), _p("Collected", s_th)]
        sdata = [header]
        for sup in snapshot.suppliers.items:
            moq_txt = sup.moq.strip() if sup.moq and sup.moq.strip() else "Not listed"
            price_txt = sup.price_range.strip() if sup.price_range and sup.price_range.strip() else "Not listed"
            sdata.append(
                [
                    _p(f"{sup.name}\n{sup.city or ''}", s_key),
                    _p(sup.product or "Not listed", s_val),
                    _p(f"MOQ: {moq_txt}\nPrice: {price_txt}", s_val),
                    _p(sup.source_link, s_val),
                    _p(sup.added_on, s_val),
                ]
            )
        stbl = Table(sdata, colWidths=[w * 0.21, w * 0.20, w * 0.20, w * 0.27, w * 0.12], repeatRows=1)
        stbl.setStyle(
            TableStyle(
                [
                    ("BACKGROUND", (0, 0), (-1, 0), COL_INK),
                    ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, COL_LINEN]),
                    ("GRID", (0, 0), (-1, -1), 0.5, COL_ICE),
                    ("VALIGN", (0, 0), (-1, -1), "TOP"),
                    ("LEFTPADDING", (0, 0), (-1, -1), 5),
                    ("RIGHTPADDING", (0, 0), (-1, -1), 5),
                    ("TOPPADDING", (0, 0), (-1, -1), 4),
                    ("BOTTOMPADDING", (0, 0), (-1, -1), 4),
                ]
            )
        )
        story.append(Spacer(1, 3))
        story.append(stbl)

    # 8. Assumptions, Sources & Dates
    story.append(_p("8. Assumptions, Sources & Dates", s_h2))
    def _clean_ts(raw: str | None) -> str:
        if not raw:
            return "Not done yet"
        return raw[:19].replace("T", " ") + " UTC"

    source_rows: list[tuple[str, str]] = [
        ("Blueprint generated", _clean_ts(snapshot.generated_at)),
        ("Finance saved", _clean_ts(snapshot.finance.updated_at)),
        ("Latest simulation saved", _clean_ts(snapshot.simulation.latest.created_at) if snapshot.simulation.latest else "Not done yet"),
        ("Latest Radar saved", _clean_ts(snapshot.radar.created_at)),
        ("Legal conditions updated", _clean_ts(snapshot.legal.conditions_updated_at)),
    ]
    story.append(_kv_table(source_rows, w, s_key, s_val))
    story.append(Spacer(1, 5))
    for disc in snapshot.disclaimers:
        story.append(_p(f"• {disc}", s_muted))

    def _draw_footer(canvas: Any, doc_obj: Any) -> None:
        canvas.saveState()
        canvas.setFont(FONT_REGULAR, 7.5)
        canvas.setFillColor(COL_MUTED)
        canvas.drawString(16 * mm, 9 * mm, "FLUXORA Blueprint — Estimates, not guarantees. Guidance, not legal advice.")
        canvas.drawRightString(A4[0] - 16 * mm, 9 * mm, f"Page {doc_obj.page}")
        canvas.restoreState()

    doc.build(story, onFirstPage=_draw_footer, onLaterPages=_draw_footer)
    return buf.getvalue()
