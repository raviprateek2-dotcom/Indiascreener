"""
Factor Rankings & Multi-Factor Composite Suite (QVGM).
Indiscreener Institutional Intelligence Engine.

Computes 0-100 percentile rankings, against every company in the same
sector as the target (or the whole universe if sector is unknown), for:
- Quality (Q): ROE, ROCE, D/E, OPM
- Value (V): P/E, P/B, Dividend Yield
- Growth (G): 3Y Revenue CAGR, 3Y Net Profit CAGR
- Momentum (M): SMA50/SMA200 trend ratio, RSI 14

Every field read here must exist on app.services.screener.snapshot's row
shape under that exact name -- a mismatch doesn't raise (dict.get returns
None, _percentile silently returns the neutral default of 50), so a typo
here degrades a real factor to a constant 50 for every company rather
than failing loudly. See CHANGE_LEDGER.md Cycle 7 for the four field
names that were wrong from the day this was written.
"""

from __future__ import annotations

from typing import Any

from sqlalchemy.orm import Session

from app.services.screener.snapshot import get_cached_snapshot


def _percentile(val: float | None, all_vals: list[float], reverse: bool = False) -> int:
    """
    Computes percentile rank (0-100) of a value in a list of floats.
    If reverse=True, lower values get higher percentiles (e.g. lower PE is better value).
    """
    if val is None or not all_vals:
        return 50

    valid = [v for v in all_vals if v is not None]
    if not valid:
        return 50

    if reverse:
        # Lower is better
        count = sum(1 for x in valid if x >= val)
    else:
        # Higher is better
        count = sum(1 for x in valid if x <= val)

    pct = int(round((count / len(valid)) * 100))
    return max(1, min(99, pct))


def compute_company_qvgm(db: Session, symbol: str) -> dict[str, Any]:
    """
    Computes QVGM composite scores and sector ranks for a given symbol.
    """
    rows, _ = get_cached_snapshot(db)
    if not rows:
        return {
            "quality": 50,
            "value": 50,
            "growth": 50,
            "momentum": 50,
            "composite": 50,
            "rank_in_sector": None,
            "total_in_sector": None,
        }

    target = next((r for r in rows if r.get("symbol") == symbol.upper()), None)
    if not target:
        return {
            "quality": 50,
            "value": 50,
            "growth": 50,
            "momentum": 50,
            "composite": 50,
            "rank_in_sector": None,
            "total_in_sector": None,
        }

    sector = target.get("sector")
    sector_rows = [r for r in rows if r.get("sector") == sector] if sector else rows

    # 1. Quality Factor (High ROE, High ROCE, High OPM, Low D/E)
    roes = [float(r["roe"]) for r in rows if r.get("roe") is not None]
    roces = [float(r["roce"]) for r in rows if r.get("roce") is not None]
    des = [float(r["debt_to_equity"]) for r in rows if r.get("debt_to_equity") is not None]
    opms = [float(r["opm_pct"]) for r in rows if r.get("opm_pct") is not None]

    p_roe = _percentile(target.get("roe"), roes)
    p_roce = _percentile(target.get("roce"), roces)
    p_de = _percentile(target.get("debt_to_equity"), des, reverse=True)
    p_opm = _percentile(target.get("opm_pct"), opms)
    quality_score = int(round(0.35 * p_roe + 0.35 * p_roce + 0.15 * p_de + 0.15 * p_opm))

    # 2. Value Factor (Low PE, Low P/B, High Div Yield). No EV/EBITDA --
    # the snapshot doesn't carry it (no verified IndianAPI field; see
    # ValuationHistory.ev_ebitda's own docstring), so it's not part of
    # this composite despite the module docstring's original ambition.
    pes = [float(r["pe"]) for r in rows if r.get("pe") is not None and float(r["pe"]) > 0]
    ptbs = [float(r["ptb"]) for r in rows if r.get("ptb") is not None and float(r["ptb"]) > 0]
    divs = [float(r["dividend_yield"]) for r in rows if r.get("dividend_yield") is not None]

    p_pe = _percentile(target.get("pe"), pes, reverse=True)
    p_pb = _percentile(target.get("ptb"), ptbs, reverse=True)
    p_div = _percentile(target.get("dividend_yield"), divs)
    value_score = int(round(0.40 * p_pe + 0.40 * p_pb + 0.20 * p_div))

    # 3. Growth Factor (3Y Revenue CAGR, 3Y Net Profit CAGR)
    sales_g = [float(r["revenue_cagr_3y"]) for r in rows if r.get("revenue_cagr_3y") is not None]
    profit_g = [
        float(r["net_profit_cagr_3y"]) for r in rows if r.get("net_profit_cagr_3y") is not None
    ]

    p_sg = _percentile(target.get("revenue_cagr_3y"), sales_g)
    p_pg = _percentile(target.get("net_profit_cagr_3y"), profit_g)
    growth_score = int(round(0.50 * p_sg + 0.50 * p_pg))

    # 4. Momentum Factor (SMA50/SMA200 trend ratio, RSI). No 1-year total
    # return field exists on the snapshot row -- sma_ratio (>1 means the
    # short-term average is above the long-term one) is the real,
    # already-computed trend signal closest to what "return_1y" was
    # trying to express, not a fabricated substitute.
    rets = [float(r["sma_ratio"]) for r in rows if r.get("sma_ratio") is not None]
    rsis = [float(r["rsi_14"]) for r in rows if r.get("rsi_14") is not None]

    p_ret = _percentile(target.get("sma_ratio"), rets)
    p_rsi = _percentile(target.get("rsi_14"), rsis)
    momentum_score = int(round(0.65 * p_ret + 0.35 * p_rsi))

    composite_score = int(
        round(
            0.30 * quality_score + 0.25 * value_score + 0.25 * growth_score + 0.20 * momentum_score
        )
    )

    # Sector Ranking
    sector_scores = []
    for s_row in sector_rows:
        s_sym = s_row.get("symbol")
        if not s_sym:
            continue
        s_roe = _percentile(s_row.get("roe"), roes)
        s_pe = _percentile(s_row.get("pe"), pes, reverse=True)
        s_sg = _percentile(s_row.get("revenue_cagr_3y"), sales_g)
        s_ret = _percentile(s_row.get("sma_ratio"), rets)
        comp = int(round(0.30 * s_roe + 0.25 * s_pe + 0.25 * s_sg + 0.20 * s_ret))
        sector_scores.append((s_sym, comp))

    sector_scores.sort(key=lambda x: x[1], reverse=True)
    rank = next((i + 1 for i, item in enumerate(sector_scores) if item[0] == symbol.upper()), 1)

    return {
        "symbol": symbol.upper(),
        "quality": quality_score,
        "value": value_score,
        "growth": growth_score,
        "momentum": momentum_score,
        "composite": composite_score,
        "rank_in_sector": rank,
        "total_in_sector": len(sector_scores),
        "sector": sector,
    }
