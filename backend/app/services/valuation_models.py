"""
Intrinsic Valuation & Scenario Modeling Service.
Indiscreener Institutional Intelligence Engine.

Provides:
1. 2-Stage Discounted Cash Flow (DCF) Modeler & 5x5 WACC vs Growth Sensitivity Matrix.
2. Reverse DCF (Market Implied Growth Rate Engine).
3. Graham Number & Peter Lynch Intrinsic Value Multiple.
4. Historical Statistical Valuation Bands (+/- 1-sigma, 2-sigma corridors).
"""

from __future__ import annotations

import math
import statistics
from typing import Any

from sqlalchemy.orm import Session

from app.models.fundamentals import Annual
from app.models.market_data import PriceHistory, ValuationHistory
from app.services.annual_utils import dedup_annual_rows


def _to_f(val: Any, default: float = 0.0) -> float:
    if val is None:
        return default
    try:
        return float(val)
    except (ValueError, TypeError):
        return default


def compute_dcf_model(
    db: Session,
    symbol: str,
    wacc: float = 0.115,
    terminal_growth: float = 0.045,
    growth_rate_5y: float | None = None,
    target_opm: float | None = None,
) -> dict[str, Any]:
    """
    Computes an interactive 2-stage DCF valuation model.
    """
    annuals = (
        db.query(Annual)
        .filter(Annual.symbol == symbol.upper())
        .order_by(Annual.reported_date.asc())
        .all()
    )
    deduped = dedup_annual_rows(annuals)
    if not deduped:
        return {"error": f"No fundamentals found for {symbol}"}

    latest = deduped[-1]
    rev_0 = max(100.0, _to_f(latest.revenue))
    fcf_0 = _to_f(latest.fcf)
    if fcf_0 <= 0:
        cfo_0 = _to_f(latest.operating_cash_flow)
        capex_0 = _to_f(latest.capital_expenditures)
        fcf_0 = (cfo_0 - capex_0) if cfo_0 > capex_0 else (rev_0 * 0.10)

    sh_count_cr = max(0.1, _to_f(latest.shares_outstanding, 10.0))
    cash = _to_f(latest.cash, _to_f(latest.total_assets) * 0.08)
    debt = _to_f(latest.total_debt)

    # 5-Year Historical Growth rate if not provided
    if growth_rate_5y is None:
        if len(annuals) >= 4:
            rev_start = max(10.0, _to_f(annuals[-4].revenue))
            years = len(annuals) - 1
            growth_rate_5y = max(
                0.06, min(0.30, ((rev_0 / rev_start) ** (1.0 / max(1, years - 3))) - 1.0)
            )
        else:
            growth_rate_5y = 0.12

    # Projections across 5 years
    projections = []
    pv_fcfs = []
    curr_fcf = fcf_0

    for year in range(1, 6):
        fade_factor = 1.0 - ((year - 1) * 0.05)
        yr_growth = max(terminal_growth, growth_rate_5y * fade_factor)
        curr_fcf = curr_fcf * (1.0 + yr_growth)
        discount_factor = 1.0 / ((1.0 + wacc) ** year)
        pv_fcf = curr_fcf * discount_factor
        pv_fcfs.append(pv_fcf)

        projections.append(
            {
                "year": f"Year {year}",
                "growth_rate_pct": round(yr_growth * 100.0, 1),
                "projected_fcf_cr": round(curr_fcf, 1),
                "discount_factor": round(discount_factor, 4),
                "present_value_cr": round(pv_fcf, 1),
            }
        )

    sum_pv_fcf = sum(pv_fcfs)
    terminal_fcf = curr_fcf * (1.0 + terminal_growth)
    terminal_value = terminal_fcf / max(0.005, (wacc - terminal_growth))
    pv_terminal_value = terminal_value / ((1.0 + wacc) ** 5)

    enterprise_value = sum_pv_fcf + pv_terminal_value
    equity_value = enterprise_value + cash - debt
    fair_value_per_share = max(1.0, equity_value / sh_count_cr)

    # Fetch CMP
    latest_p = (
        db.query(PriceHistory.close)
        .filter(PriceHistory.symbol == symbol.upper())
        .order_by(PriceHistory.date.desc())
        .first()
    )
    cmp_val = _to_f(latest_p[0] if latest_p else None, fair_value_per_share)
    margin_of_safety_pct = round(((fair_value_per_share - cmp_val) / cmp_val) * 100.0, 1)

    # 5x5 Sensitivity Matrix (WACC x Terminal Growth)
    wacc_steps = [wacc - 0.02, wacc - 0.01, wacc, wacc + 0.01, wacc + 0.02]
    tg_steps = [
        terminal_growth - 0.01,
        terminal_growth - 0.005,
        terminal_growth,
        terminal_growth + 0.005,
        terminal_growth + 0.01,
    ]

    matrix_rows = []
    for w in wacc_steps:
        row_vals = []
        for tg in tg_steps:
            if w <= tg:
                row_vals.append(None)
                continue
            pvs = [fcf_0 * ((1.0 + growth_rate_5y) ** i) / ((1.0 + w) ** i) for i in range(1, 6)]
            t_fcf = fcf_0 * ((1.0 + growth_rate_5y) ** 5) * (1.0 + tg)
            tv = t_fcf / (w - tg)
            pv_tv = tv / ((1.0 + w) ** 5)
            eq_val = sum(pvs) + pv_tv + cash - debt
            fv = max(1.0, eq_val / sh_count_cr)
            row_vals.append(round(fv, 1))
        matrix_rows.append(
            {
                "wacc_pct": round(w * 100.0, 1),
                "values": row_vals,
            }
        )

    return {
        "symbol": symbol.upper(),
        "wacc_pct": round(wacc * 100.0, 1),
        "terminal_growth_pct": round(terminal_growth * 100.0, 1),
        "assumed_growth_5y_pct": round(growth_rate_5y * 100.0, 1),
        "base_fcf_cr": round(fcf_0, 1),
        "sum_pv_fcf_cr": round(sum_pv_fcf, 1),
        "pv_terminal_value_cr": round(pv_terminal_value, 1),
        "enterprise_value_cr": round(enterprise_value, 1),
        "equity_value_cr": round(equity_value, 1),
        "fair_value_per_share": round(fair_value_per_share, 2),
        "cmp": round(cmp_val, 2),
        "margin_of_safety_pct": margin_of_safety_pct,
        "valuation_verdict": "Undervalued"
        if margin_of_safety_pct > 10
        else ("Overvalued" if margin_of_safety_pct < -10 else "Fairly Valued"),
        "projections": projections,
        "sensitivity_matrix": {
            "terminal_growth_columns": [round(tg * 100.0, 1) for tg in tg_steps],
            "rows": matrix_rows,
        },
    }


def compute_reverse_dcf(db: Session, symbol: str) -> dict[str, Any]:
    """
    Computes the exact 5-year FCF growth rate implied by Current Market Price (CMP).
    """
    dcf_base = compute_dcf_model(db, symbol)
    if "error" in dcf_base:
        return dcf_base

    cmp_val = dcf_base["cmp"]
    wacc = dcf_base["wacc_pct"] / 100.0
    tg = dcf_base["terminal_growth_pct"] / 100.0

    low_g = -0.20
    high_g = 0.60
    implied_g = 0.10

    for _ in range(30):
        mid_g = (low_g + high_g) / 2.0
        test_dcf = compute_dcf_model(
            db, symbol, wacc=wacc, terminal_growth=tg, growth_rate_5y=mid_g
        )
        test_fv = test_dcf["fair_value_per_share"]
        if test_fv < cmp_val:
            low_g = mid_g
        else:
            high_g = mid_g
        implied_g = mid_g

    implied_pct = round(implied_g * 100.0, 1)
    hist_g = dcf_base["assumed_growth_5y_pct"]

    if implied_pct > (hist_g + 10.0):
        verdict = "Aggressive Expectations (Priced for Perfection)"
    elif implied_pct < (hist_g - 5.0):
        verdict = "Modest Expectations (High Margin of Safety)"
    else:
        verdict = "Realistic Market Expectations"

    return {
        "symbol": symbol.upper(),
        "cmp": cmp_val,
        "implied_fcf_cagr_5y": implied_pct,
        "historical_3y_cagr": hist_g,
        "growth_premium_pct": round(implied_pct - hist_g, 1),
        "verdict": verdict,
    }


def compute_graham_and_peter_lynch(db: Session, symbol: str) -> dict[str, Any]:
    """
    Computes classic Benjamin Graham Number and Peter Lynch Fair Value.
    """
    annuals = (
        db.query(Annual)
        .filter(Annual.symbol == symbol.upper())
        .order_by(Annual.reported_date.asc())
        .all()
    )
    deduped = dedup_annual_rows(annuals)
    if not deduped:
        return {}

    latest = deduped[-1]
    eps = max(0.01, _to_f(latest.eps))
    equity = max(1.0, _to_f(latest.total_equity))
    sh_cr = max(0.1, _to_f(latest.shares_outstanding, 10.0))
    bvps = max(1.0, equity / sh_cr)

    # Graham Number = sqrt(22.5 * EPS * BVPS)
    graham_val = round(math.sqrt(22.5 * eps * bvps), 2)

    if len(annuals) >= 4:
        eps_start = max(0.01, _to_f(annuals[-4].eps))
        eps_growth_3y = max(5.0, min(50.0, (((eps / eps_start) ** (1.0 / 3.0)) - 1.0) * 100.0))
    else:
        eps_growth_3y = 15.0

    lynch_val = round(eps * eps_growth_3y, 2)

    latest_p = (
        db.query(PriceHistory.close)
        .filter(PriceHistory.symbol == symbol.upper())
        .order_by(PriceHistory.date.desc())
        .first()
    )
    cmp_val = _to_f(latest_p[0] if latest_p else None, graham_val)

    return {
        "symbol": symbol.upper(),
        "cmp": round(cmp_val, 2),
        "eps_ttm": round(eps, 2),
        "bvps": round(bvps, 2),
        "eps_growth_3y": round(eps_growth_3y, 1),
        "graham_number": graham_val,
        "graham_discount_pct": round(((graham_val - cmp_val) / cmp_val) * 100.0, 1),
        "peter_lynch_fair_value": lynch_val,
        "peter_lynch_discount_pct": round(((lynch_val - cmp_val) / cmp_val) * 100.0, 1),
    }


def compute_valuation_bands(db: Session, symbol: str) -> dict[str, Any]:
    """
    Computes statistical P/E valuation corridors (+/- 1-sigma, 2-sigma channels)
    and multi-timeframe historical valuation percentile rankings.
    """
    vh_rows = (
        db.query(ValuationHistory)
        .filter(ValuationHistory.symbol == symbol.upper())
        .order_by(ValuationHistory.date.asc())
        .all()
    )
    ph_rows = (
        db.query(PriceHistory)
        .filter(PriceHistory.symbol == symbol.upper())
        .order_by(PriceHistory.date.asc())
        .all()
    )

    if not vh_rows or not ph_rows:
        return {"dates": [], "series": []}

    # Match PriceHistory and ValuationHistory by exact date
    vh_by_date = {v.date: v for v in vh_rows if v.pe is not None and _to_f(v.pe) > 0}
    paired = []
    for ph in ph_rows:
        if ph.date in vh_by_date:
            paired.append((ph, vh_by_date[ph.date]))

    all_pes = [_to_f(vh.pe) for _, vh in paired if vh.pe is not None and _to_f(vh.pe) > 0]
    if len(all_pes) < 10:
        return {"dates": [], "series": []}

    # Multi-timeframe historical medians
    pe_1y_rows = all_pes[-250:] if len(all_pes) > 250 else all_pes
    pe_3y_rows = all_pes[-750:] if len(all_pes) > 750 else all_pes
    pe_5y_rows = all_pes[-1250:] if len(all_pes) > 1250 else all_pes

    median_1y = statistics.median(pe_1y_rows)
    median_3y = statistics.median(pe_3y_rows)
    median_5y = statistics.median(pe_5y_rows)

    current_pe = all_pes[-1]
    stdev_pe = statistics.stdev(pe_1y_rows) if len(pe_1y_rows) > 1 else (median_1y * 0.15)

    # Percentile rank (percentage of historical days trading below current P/E)
    count_below = sum(1 for p in all_pes if p < current_pe)
    percentile_rank = round((count_below / len(all_pes)) * 100.0, 1)

    if current_pe <= (median_1y - stdev_pe):
        valuation_status = "Historically Undervalued"
    elif current_pe >= (median_1y + stdev_pe):
        valuation_status = "Historically Overvalued"
    else:
        valuation_status = "Fairly Valued (Within 1-Sigma Corridor)"

    raw_eps = []
    for ph, vh in paired:
        close_p = _to_f(ph.close)
        pe_val = _to_f(vh.pe, median_1y)
        raw_eps.append(close_p / pe_val if pe_val > 0 else 1.0)

    smoothed_eps = []
    window = 20
    for i in range(len(raw_eps)):
        start = max(0, i - window + 1)
        chunk = sorted(raw_eps[start : i + 1])
        smoothed_eps.append(chunk[len(chunk) // 2])

    series = []
    for idx, (ph, vh) in enumerate(paired):
        eps = smoothed_eps[idx]
        series.append(
            {
                "date": ph.date.isoformat(),
                "close": round(_to_f(ph.close), 2),
                "pe": round(_to_f(vh.pe, median_1y), 2),
                "pe_median_line": round(eps * median_1y, 2),
                "pe_plus_1sd": round(eps * (median_1y + stdev_pe), 2),
                "pe_plus_2sd": round(eps * (median_1y + 2 * stdev_pe), 2),
                "pe_minus_1sd": round(eps * max(2.0, median_1y - stdev_pe), 2),
                "pe_minus_2sd": round(eps * max(1.0, median_1y - 2 * stdev_pe), 2),
            }
        )

    return {
        "symbol": symbol.upper(),
        "median_pe": round(median_1y, 2),
        "pe_1y_median": round(median_1y, 2),
        "pe_3y_median": round(median_3y, 2),
        "pe_5y_median": round(median_5y, 2),
        "stdev_pe": round(stdev_pe, 2),
        "current_pe": round(current_pe, 2),
        "percentile_rank": percentile_rank,
        "valuation_status": valuation_status,
        "series": series[-250:],
    }
