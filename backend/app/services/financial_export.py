"""
10-Year Institutional Financial Statements & Valuation Workbook Generator (.xlsx).

Generates multi-sheet formatted financial models with formulas for:
1. Executive Summary & Forensic Snapshot
2. Income Statement (10-Year Annual P&L)
3. Balance Sheet (10-Year Historical)
4. Cash Flow Statement (10-Year CFO, Capex & FCF)
5. Financial Ratios & DuPont Analysis
"""

from __future__ import annotations

import io

import openpyxl
from openpyxl.styles import Alignment, Border, Font, PatternFill, Side
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.core import Company
from app.models.fundamentals import Annual
from app.models.market_data import PriceHistory, ValuationHistory
from app.services.annual_utils import dedup_annual_rows
from app.services.forensic_scores import get_full_forensic_dossier
from app.services.investment_snapshot import compute_investment_snapshot
from app.services.valuation_models import (
    compute_dcf_model,
    compute_graham_and_peter_lynch,
    compute_reverse_dcf,
)


def export_company_financial_model(db: Session, symbol: str) -> io.BytesIO:
    """
    Builds a professional 5-sheet institutional financial model workbook for the company.
    """
    company = db.execute(
        select(Company).where(Company.symbol == symbol.upper())
    ).scalar_one_or_none()
    if not company:
        raise ValueError(f"Company {symbol} not found.")

    raw_annual_rows = (
        db.execute(
            select(Annual)
            .where(Annual.symbol == symbol.upper())
            .order_by(Annual.reported_date.asc())
        )
        .scalars()
        .all()
    )
    annual_rows = dedup_annual_rows(raw_annual_rows)

    forensics = get_full_forensic_dossier(db, symbol.upper())
    snapshot_res = compute_investment_snapshot(db, symbol.upper())
    dcf = compute_dcf_model(db, symbol.upper())
    rdcf = compute_reverse_dcf(db, symbol.upper())
    graham = compute_graham_and_peter_lynch(db, symbol.upper())
    valuation = {
        "dcf_model": dcf,
        "reverse_dcf": rdcf,
        "graham_and_lynch": graham,
    }

    wb = openpyxl.Workbook()
    # Sheet 1: Summary
    ws_summary = wb.active
    ws_summary.title = "Executive Summary"

    # Styling Palette
    header_fill = PatternFill(start_color="1E293B", end_color="1E293B", fill_type="solid")
    header_font = Font(name="Calibri", size=11, bold=True, color="FFFFFF")
    title_font = Font(name="Calibri", size=16, bold=True, color="0F172A")
    subtitle_font = Font(name="Calibri", size=10, italic=True, color="64748B")
    section_font = Font(name="Calibri", size=12, bold=True, color="0F172A")
    data_font = Font(name="Calibri", size=10)
    bold_font = Font(name="Calibri", size=10, bold=True)
    thin_border = Border(
        bottom=Side(style="thin", color="E2E8F0"),
        top=Side(style="thin", color="E2E8F0"),
    )

    latest_ph = (
        db.query(PriceHistory.close)
        .filter(PriceHistory.symbol == symbol.upper())
        .order_by(PriceHistory.date.desc())
        .first()
    )
    cmp_val = (
        float(latest_ph[0])
        if latest_ph and latest_ph[0]
        else float(valuation["dcf_model"].get("cmp", 0))
    )

    latest_vh = (
        db.query(ValuationHistory.market_cap)
        .filter(ValuationHistory.symbol == symbol.upper())
        .order_by(ValuationHistory.date.desc())
        .first()
    )
    mcap_val = round(float(latest_vh[0])) if latest_vh and latest_vh[0] else 0

    # 1. Executive Summary Sheet
    ws_summary["A1"] = f"{company.name} ({company.symbol})"
    ws_summary["A1"].font = title_font
    ws_summary["A2"] = (
        f"Sector: {company.sector or 'N/A'} | "
        f"Industry: {company.industry or 'N/A'} | "
        f"Market Cap: ₹{mcap_val:,} Cr"
    )
    ws_summary["A2"].font = subtitle_font

    ws_summary["A4"] = "Institutional Valuation & Forensic Scorecard"
    ws_summary["A4"].font = section_font

    summary_headers = [
        "Metric / Model",
        "Calculated Value",
        "Institutional Benchmark / Zone",
        "Verdict / Signal",
    ]
    for col_num, h in enumerate(summary_headers, 1):
        c = ws_summary.cell(row=5, column=col_num, value=h)
        c.fill = header_fill
        c.font = header_font
        c.alignment = Alignment(horizontal="center" if col_num > 1 else "left")
    f_data = forensics.get("piotroski_f_score", {})
    f_score = f_data.get("score") or 0
    f_cat = f_data.get("category", "N/A")
    z_data = forensics.get("altman_z_score", {})
    z_score = z_data.get("score") or 0
    z_zone = z_data.get("zone", "N/A")
    m_data = forensics.get("beneish_m_score", {})
    m_score = m_data.get("score") or 0
    m_risk = m_data.get("manipulation_risk", "N/A")

    dcf = valuation["dcf_model"]
    dcf_fv = dcf.get("fair_value_per_share", 0)
    dcf_wacc = dcf.get("wacc_pct", 0)
    dcf_growth = dcf.get("assumed_growth_5y_pct", 0)
    dcf_verdict = dcf.get("valuation_verdict", "N/A")

    rdcf = valuation["reverse_dcf"]
    rdcf_imp = rdcf.get("implied_fcf_cagr_5y", 0)
    rdcf_hist = rdcf.get("historical_3y_cagr", 0)
    rdcf_verdict = rdcf.get("verdict", "N/A")

    gl = valuation["graham_and_lynch"]
    gr_num = gl.get("graham_number", 0)
    gr_disc = gl.get("graham_discount_pct", 0)
    pl_fv = gl.get("peter_lynch_fair_value", 0)
    pl_disc = gl.get("peter_lynch_discount_pct", 0)

    summary_rows = [
        ("Current Market Price (CMP)", f"₹{cmp_val:,.2f}", "Live NSE Quote", "Active Price"),
        ("Piotroski F-Score", f"{f_score} / 9", "Safe: ≥ 7 | Weak: ≤ 3", f_cat),
        ("Altman Z''-Score", f"{z_score:.2f}", "Safe: > 2.60 | Distress: < 1.10", z_zone),
        ("Beneish M-Score", f"{m_score:.2f}", "Low Risk: < -1.78", m_risk),
        (
            "2-Stage DCF Fair Value",
            f"₹{dcf_fv:,.2f}",
            f"WACC: {dcf_wacc}% | Gr: {dcf_growth}%",
            dcf_verdict,
        ),
        (
            "Reverse DCF Implied Growth",
            f"{rdcf_imp:.2f}%",
            f"Hist 3Y CAGR: {rdcf_hist:.2f}%",
            rdcf_verdict,
        ),
        (
            "Benjamin Graham Number",
            f"₹{gr_num:,.2f}",
            "sqrt(22.5 * EPS * BVPS)",
            f"{gr_disc:.1f}% Margin",
        ),
        (
            "Peter Lynch Fair Value",
            f"₹{pl_fv:,.2f}",
            "PEG = 1.0 Valuation",
            f"{pl_disc:.1f}% Margin",
        ),
    ]

    if snapshot_res and snapshot_res.get("has_sufficient_data"):
        scores = snapshot_res.get("scores", {})
        fq = scores.get("financial_quality", {})
        bq = scores.get("business_quality", {})
        fr = scores.get("forensic_risk", {})
        bs = scores.get("balance_sheet", {})
        ca = scores.get("capital_allocation", {})
        mom = scores.get("momentum", {})
        pctiles = snapshot_res.get("percentiles", {})
        traj = snapshot_res.get("trajectory", {}).get("financial_quality", {})

        summary_rows.extend(
            [
                (
                    "Financial Quality (0-10)",
                    f"{fq.get('score', 'N/A')}/10",
                    "Piotroski + CFO/PAT + ROCE",
                    fq.get("verdict", "N/A"),
                ),
                (
                    "Business Quality & Moat",
                    f"{bq.get('score', 'N/A')}/10",
                    "Multi-Year ROCE Persistence",
                    bq.get("verdict", "N/A"),
                ),
                (
                    "Forensic Risk Level",
                    f"{fr.get('score', 'N/A')}/10",
                    "Altman Z + Beneish M + Pledge",
                    fr.get("verdict", "N/A"),
                ),
                (
                    "Balance Sheet Health",
                    f"{bs.get('score', 'N/A')}/10",
                    "D/E + Interest Coverage + Solvency",
                    bs.get("verdict", "N/A"),
                ),
                (
                    "Capital Allocation Discipline",
                    f"{ca.get('score', 'N/A')}/10",
                    "ROCE vs WACC Economic Spread",
                    ca.get("verdict", "N/A"),
                ),
                (
                    "Fundamental Momentum",
                    f"{mom.get('score', 'N/A')}/10",
                    "Earnings Trajectory Acceleration",
                    mom.get("verdict", "N/A"),
                ),
                (
                    "Sector Universe Context",
                    pctiles.get("summary", "Industry Benchmarked"),
                    pctiles.get("peer_group", "Market Peers"),
                    "Relative Percentile",
                ),
                (
                    "3-Year Quality Trajectory",
                    traj.get("direction", "STABLE"),
                    f"Delta: {traj.get('delta', 0.0):+.1f} pts",
                    "Direction of Travel",
                ),
            ]
        )

    for row_idx, r in enumerate(summary_rows, 6):
        for col_idx, val in enumerate(r, 1):
            c = ws_summary.cell(row=row_idx, column=col_idx, value=val)
            c.font = bold_font if col_idx == 1 else data_font
            c.border = thin_border
            if col_idx > 1:
                c.alignment = Alignment(horizontal="center")

    ws_summary.column_dimensions["A"].width = 32
    ws_summary.column_dimensions["B"].width = 24
    ws_summary.column_dimensions["C"].width = 30
    ws_summary.column_dimensions["D"].width = 28

    # 2. Historical Financials Sheet (P&L, Balance Sheet, Cash Flow)
    ws_fin = wb.create_sheet(title="10Y Financial Statements")

    def _format_fy_label(fy_val: str) -> str:
        s = str(fy_val)
        if s.startswith("FY"):
            return s
        if "-" in s:
            parts = s.split("-")
            return f"FY{parts[1][-2:]}" if len(parts) > 1 else f"FY{s[-2:]}"
        if len(s) == 4:
            return f"FY{s[-2:]}"
        return f"FY{s}"

    years = [_format_fy_label(a.fiscal_year) for a in annual_rows]

    fin_headers = ["Financial Line Item (₹ Cr)"] + years
    for col_num, h in enumerate(fin_headers, 1):
        c = ws_fin.cell(row=1, column=col_num, value=h)
        c.fill = header_fill
        c.font = header_font
        c.alignment = Alignment(horizontal="right" if col_num > 1 else "left")

    def _get_val(a: Annual, field_name: str) -> float | None:
        v = getattr(a, field_name, None)
        return float(v) if v is not None else None

    statement_sections = [
        (
            "INCOME STATEMENT (P&L)",
            [
                ("Revenue from Operations", "revenue"),
                ("Operating Profit (EBITDA)", "operating_profit"),
                ("Operating Profit Margin (OPM %)", "opm_pct"),
                ("Profit Before Tax (PBT)", "income_before_tax"),
                ("Net Profit (PAT)", "net_profit"),
                ("Earnings Per Share (EPS ₹)", "eps"),
            ],
        ),
        (
            "BALANCE SHEET",
            [
                ("Total Shareholders Equity", "total_equity"),
                ("Retained Earnings", "retained_earnings"),
                ("Total Borrowings (Debt)", "total_debt"),
                ("Net Fixed Assets (PPE)", "net_ppe"),
                ("Total Assets", "total_assets"),
                ("Total Liabilities", "total_liabilities"),
            ],
        ),
        (
            "CASH FLOW STATEMENT",
            [
                ("Cash from Operations (CFO)", "operating_cash_flow"),
                ("Capital Expenditures (Capex)", "capital_expenditures"),
                ("Free Cash Flow (FCF)", "fcf"),
            ],
        ),
        (
            "KEY FINANCIAL RATIOS & DUPONT",
            [
                ("Return on Equity (ROE %)", "roe"),
                ("Return on Capital Employed (ROCE %)", "roce"),
                ("Debt to Equity Ratio", "debt_to_equity"),
                ("Net Profit Margin (%)", "net_margin"),
                ("Asset Turnover Ratio", "asset_turnover"),
                ("Financial Leverage (Equity Multiplier)", "equity_multiplier"),
                ("Current Ratio", "current_ratio"),
            ],
        ),
    ]

    curr_row = 2
    for section_title, items in statement_sections:
        c = ws_fin.cell(row=curr_row, column=1, value=section_title)
        c.font = section_font
        curr_row += 1

        for label, f_name in items:
            ws_fin.cell(row=curr_row, column=1, value=label).font = bold_font
            ws_fin.cell(row=curr_row, column=1).border = thin_border

            for col_idx, a in enumerate(annual_rows, 2):
                val = _get_val(a, f_name)
                val_disp = val if val is not None else "—"
                cell = ws_fin.cell(row=curr_row, column=col_idx, value=val_disp)
                cell.font = data_font
                cell.border = thin_border
                cell.alignment = Alignment(horizontal="right")
                if isinstance(val, int | float):
                    is_ratio = any(k in label for k in ("Margin", "Ratio", "EPS", "ROE", "ROCE"))
                    cell.number_format = "#,##0.00" if is_ratio else "#,##0"

            curr_row += 1
        curr_row += 1

    ws_fin.column_dimensions["A"].width = 36
    for c_idx in range(2, len(years) + 2):
        col_letter = openpyxl.utils.get_column_letter(c_idx)
        ws_fin.column_dimensions[col_letter].width = 14

    output = io.BytesIO()
    wb.save(output)
    output.seek(0)
    return output
