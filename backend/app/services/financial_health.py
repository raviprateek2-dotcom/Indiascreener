"""
Financial Health & Pros/Cons Diagnostic Engine.
Indiscreener Institutional Intelligence Engine.

Synthesizes deterministic accounting rules across:
- Balance sheet solvency & deleveraging
- Profitability & margin trajectories
- Cash flow conversion quality
- Working capital efficiency
- Shareholding & promoter stability
"""

from __future__ import annotations

from typing import Any

from sqlalchemy.orm import Session

from app.models.fundamentals import Annual, ShareholdingPattern
from app.models.market_data import ValuationHistory
from app.services.annual_utils import dedup_annual_rows


def _to_f(val: Any, default: float = 0.0) -> float:
    if val is None:
        return default
    try:
        return float(val)
    except (ValueError, TypeError):
        return default


def generate_financial_health_summary(db: Session, symbol: str) -> dict[str, Any]:
    """
    Generates algorithmic, deterministic Pros and Risks for a company.
    """
    raw_annuals = (
        db.query(Annual)
        .filter(Annual.symbol == symbol.upper())
        .order_by(Annual.reported_date.asc())
        .all()
    )
    annuals = dedup_annual_rows(raw_annuals)
    if not annuals:
        return {"symbol": symbol.upper(), "pros": [], "cons": []}

    latest = annuals[-1]
    prev = annuals[-2] if len(annuals) > 1 else latest
    t4 = annuals[-4] if len(annuals) >= 4 else annuals[0]

    pros: list[str] = []
    cons: list[str] = []

    # 1. ROE Analysis
    roe_0 = _to_f(latest.roe)
    roe_avg = sum(_to_f(a.roe) for a in annuals[-3:]) / min(3, len(annuals))
    if roe_0 >= 20.0:
        pros.append(f"Company has delivered a high Return on Equity (ROE) of {roe_0:.1f}%.")
    elif roe_avg >= 18.0:
        pros.append(f"Company has a solid 3-year average ROE of {roe_avg:.1f}%.")
    elif 0 < roe_0 < 10.0:
        cons.append(f"Return on Equity (ROE) is currently modest at {roe_0:.1f}%.")

    # 2. Debt & Deleveraging
    debt_0 = _to_f(latest.total_debt)
    equity_0 = max(1.0, _to_f(latest.total_equity))
    de_ratio = _to_f(latest.debt_to_equity, debt_0 / equity_0)
    debt_prev = _to_f(prev.total_debt)

    if de_ratio <= 0.05:
        pros.append(
            f"Company is virtually debt-free with a Debt-to-Equity ratio of {de_ratio:.2f}x."
        )
    elif de_ratio < 0.5:
        pros.append(f"Company maintains conservative leverage with D/E of {de_ratio:.2f}x.")
    elif de_ratio > 1.8:
        cons.append(
            f"Company has elevated financial leverage with Debt-to-Equity of {de_ratio:.2f}x."
        )

    if debt_prev > 0 and debt_0 < (debt_prev * 0.88):
        reduction_pct = round(((debt_prev - debt_0) / debt_prev) * 100.0, 1)
        pros.append(
            f"Company has reduced borrowings by {reduction_pct}% over the last fiscal year."
        )

    # 3. Profit Growth & Sales Growth (3-Year CAGR)
    rev_0 = max(1.0, _to_f(latest.revenue))
    rev_start = max(1.0, _to_f(t4.revenue))
    np_0 = _to_f(latest.net_profit)
    raw_np_start = _to_f(t4.net_profit)

    years = max(1, len(annuals) - 1)
    sales_cagr = round((((rev_0 / rev_start) ** (1.0 / min(3, years))) - 1.0) * 100.0, 1)
    if raw_np_start > 0 and np_0 > 0:
        profit_cagr = round((((np_0 / raw_np_start) ** (1.0 / min(3, years))) - 1.0) * 100.0, 1)
    else:
        profit_cagr = None

    if sales_cagr >= 15.0:
        pros.append(
            f"Company has demonstrated healthy revenue growth of {sales_cagr}% CAGR over 3 years."
        )
    elif 0 <= sales_cagr < 4.0:
        cons.append(
            f"Company has experienced sluggish sales growth of {sales_cagr}% CAGR over 3 years."
        )

    if profit_cagr is not None and profit_cagr >= 18.0:
        pros.append(f"Net profit has grown at an impressive {profit_cagr}% CAGR over 3 years.")

    # 4. Cash Flow Conversion & Accounting Quality
    cfo_0 = _to_f(latest.operating_cash_flow)
    cfo_prev = _to_f(prev.operating_cash_flow)
    if np_0 > 0 and cfo_0 >= (np_0 * 0.9):
        fcf_conv = round((cfo_0 / np_0) * 100.0, 1)
        pros.append(
            f"Strong cash generation: Operating Cash Flow is {fcf_conv}% of reported Net Profit."
        )
    elif np_0 > 0 and cfo_0 < (np_0 * 0.5):
        cons.append("Cash conversion lag: Operating Cash Flow is below 50% of reported Net Profit.")

    if np_0 > 0 and cfo_0 < 0 and cfo_prev < 0:
        cons.append(
            "Persistent negative operating cash flow despite reported positive accounting profits."
        )

    # 5. Shareholding & Governance Pledges
    sh_row = (
        db.query(ShareholdingPattern)
        .filter(ShareholdingPattern.symbol == symbol.upper())
        .order_by(ShareholdingPattern.as_of_date.desc())
        .first()
    )
    if sh_row:
        pledge = _to_f(sh_row.promoter_pledge_pct)
        promoter = _to_f(sh_row.promoter_pct)
        fii = _to_f(sh_row.fii_pct)
        dii = _to_f(sh_row.dii_pct)

        if pledge > 20.0:
            cons.append(
                f"High promoter pledge of {pledge:.1f}% indicates elevated encumbrance risk."
            )
        elif pledge > 5.0:
            cons.append(f"Promoter pledge stands at {pledge:.1f}%, which requires monitoring.")
        elif pledge == 0.0 and promoter > 50.0:
            pros.append(f"High promoter holding of {promoter:.1f}% with zero encumbrance / pledge.")

        if (fii + dii) > 25.0:
            pros.append(
                f"High institutional backing: FIIs & DIIs hold a combined {fii + dii:.1f}%."
            )

    # 6. Valuation Multiple context
    vh = (
        db.query(ValuationHistory)
        .filter(ValuationHistory.symbol == symbol.upper())
        .order_by(ValuationHistory.date.desc())
        .first()
    )
    if vh and vh.pe:
        pe_val = _to_f(vh.pe)
        if pe_val > 65.0:
            cons.append(f"Stock is trading at an elevated valuation multiple of {pe_val:.1f}x P/E.")

    return {
        "symbol": symbol.upper(),
        "pros": pros[:6],
        "cons": cons[:6],
    }
