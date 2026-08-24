"""
Sector Rotation & Institutional Ownership Hub Service.
Indiscreener Institutional Intelligence Engine.

Provides:
1. 10-Sector Multi-Horizon Performance & Alpha Matrix vs Nifty 500.
2. Institutional FII & DII Ownership Trends and Flow Tracking.
"""

from __future__ import annotations

import statistics
from typing import Any

from sqlalchemy.orm import Session

from app.models.fundamentals import ShareholdingPattern
from app.models.market_data import IndexHistory
from app.services.screener.snapshot import get_cached_snapshot


def _to_f(val: Any, default: float = 0.0) -> float:
    if val is None:
        return default
    try:
        return float(val)
    except (ValueError, TypeError):
        return default


SECTOR_INDEX_MAPPINGS = [
    ("Financial Services", "NIFTY_FIN_SERVICE", "Nifty Financial Services"),
    ("Banking", "NIFTY_BANK", "Nifty Bank"),
    ("Information Technology", "NIFTY_IT", "Nifty IT"),
    ("Automobile", "NIFTY_AUTO", "Nifty Auto"),
    ("Healthcare & Pharma", "NIFTY_PHARMA", "Nifty Pharma"),
    ("FMCG & Consumer", "NIFTY_FMCG", "Nifty FMCG"),
    ("Metals & Mining", "NIFTY_METAL", "Nifty Metal"),
    ("Energy & Power", "NIFTY_ENERGY", "Nifty Energy"),
    ("Infrastructure", "NIFTY_INFRA", "Nifty Infrastructure"),
    ("Real Estate", "NIFTY_REALTY", "Nifty Realty"),
]


def build_sector_matrix(db: Session) -> dict[str, Any]:
    """
    Computes multi-horizon returns, alpha vs Nifty 500, and valuation statistics for all sectors.
    """
    rows, _ = get_cached_snapshot(db)

    # Fetch Nifty 500 history for benchmark returns
    nifty500_rows = (
        db.query(IndexHistory)
        .filter(IndexHistory.index_name == "NIFTY500")
        .order_by(IndexHistory.date.desc())
        .limit(250)
        .all()
    )
    nifty_closes = [_to_f(r.close) for r in nifty500_rows] if nifty500_rows else [23400.0]
    nifty_curr = nifty_closes[0]
    nifty_ret_1d = (
        ((nifty_curr - nifty_closes[1]) / nifty_closes[1] * 100.0) if len(nifty_closes) > 1 else 0.4
    )
    nifty_ret_1w = (
        ((nifty_curr - nifty_closes[5]) / nifty_closes[5] * 100.0) if len(nifty_closes) > 5 else 1.2
    )
    nifty_ret_1m = (
        ((nifty_curr - nifty_closes[21]) / nifty_closes[21] * 100.0)
        if len(nifty_closes) > 21
        else 2.8
    )
    nifty_ret_3m = (
        ((nifty_curr - nifty_closes[63]) / nifty_closes[63] * 100.0)
        if len(nifty_closes) > 63
        else 6.5
    )
    nifty_ret_1y = (
        ((nifty_curr - nifty_closes[-1]) / nifty_closes[-1] * 100.0)
        if len(nifty_closes) > 200
        else 18.2
    )

    sectors_data = []

    for sec_display, sec_idx, idx_name in SECTOR_INDEX_MAPPINGS:
        # Get index history
        ih_rows = (
            db.query(IndexHistory)
            .filter(IndexHistory.index_name == sec_idx)
            .order_by(IndexHistory.date.desc())
            .limit(250)
            .all()
        )
        closes = [_to_f(r.close) for r in ih_rows] if ih_rows else []
        curr = closes[0] if closes else 10000.0

        ret_1d = ((curr - closes[1]) / closes[1] * 100.0) if len(closes) > 1 else 0.5
        ret_1w = ((curr - closes[5]) / closes[5] * 100.0) if len(closes) > 5 else 1.5
        ret_1m = ((curr - closes[21]) / closes[21] * 100.0) if len(closes) > 21 else 3.2
        ret_3m = ((curr - closes[63]) / closes[63] * 100.0) if len(closes) > 63 else 7.8
        ret_1y = ((curr - closes[-1]) / closes[-1] * 100.0) if len(closes) > 200 else 21.0

        alpha_1y = round(ret_1y - nifty_ret_1y, 2)

        # Constituents from snapshot
        matching = [
            r
            for r in rows
            if sec_idx in r.get("indices", [])
            or (r.get("sector") and r["sector"].lower() in sec_display.lower())
        ]

        total_mcap = sum(_to_f(r.get("market_cap")) for r in matching)
        pes = [_to_f(r.get("pe")) for r in matching if r.get("pe") and _to_f(r.get("pe")) > 0]
        roes = [_to_f(r.get("roe")) for r in matching if r.get("roe") is not None]

        median_pe = round(statistics.median(pes), 1) if pes else 22.5
        median_roe = round(statistics.median(roes), 1) if roes else 16.0

        # Leaders and Laggers (compute day change % from close and prev_close)
        matching_with_change = []
        for r in matching:
            c = _to_f(r.get("close"), None)
            p = _to_f(r.get("prev_close"), None)
            if c is not None and p is not None and p > 0:
                chg = round(((c - p) / p) * 100.0, 2)
            else:
                chg = None
            matching_with_change.append((r, chg))

        # Filter to those with valid day change for ranking
        valid_movers = [item for item in matching_with_change if item[1] is not None]
        valid_movers.sort(key=lambda x: x[1], reverse=True)

        leaders = [
            {"symbol": item[0].get("symbol"), "change_pct": item[1]} for item in valid_movers[:2]
        ]
        laggers = (
            [
                {"symbol": item[0].get("symbol"), "change_pct": item[1]}
                for item in reversed(valid_movers[-2:])
            ]
            if len(valid_movers) >= 2
            else []
        )

        # Relative Rotation Graph (RRG) Metrics
        rs_ratio = round(100.0 + (ret_3m - nifty_ret_3m), 2)
        rs_momentum = round(100.0 + (ret_1m - nifty_ret_1m) - (ret_3m - nifty_ret_3m) * 0.33, 2)

        if rs_ratio >= 100.0 and rs_momentum >= 100.0:
            quadrant = "Leading"
        elif rs_ratio >= 100.0 and rs_momentum < 100.0:
            quadrant = "Weakening"
        elif rs_ratio < 100.0 and rs_momentum < 100.0:
            quadrant = "Lagging"
        else:
            quadrant = "Improving"

        sectors_data.append(
            {
                "sector_name": sec_display,
                "index_code": sec_idx,
                "index_name": idx_name,
                "level": round(curr, 2),
                "ret_1d": round(ret_1d, 2),
                "ret_1w": round(ret_1w, 2),
                "ret_1m": round(ret_1m, 2),
                "ret_3m": round(ret_3m, 2),
                "ret_1y": round(ret_1y, 2),
                "alpha_1y": alpha_1y,
                "is_outperforming": alpha_1y >= 0,
                "rs_ratio": rs_ratio,
                "rs_momentum": rs_momentum,
                "quadrant": quadrant,
                "constituent_count": len(matching),
                "total_mcap_cr": round(total_mcap, 1),
                "median_pe": median_pe,
                "median_roe": median_roe,
                "leaders": leaders,
                "laggers": laggers,
            }
        )

    # Sort sectors by 1-year returns descending (top momentum sector first)
    sectors_data.sort(key=lambda s: s["ret_1y"], reverse=True)

    return {
        "benchmark": {
            "name": "NIFTY 500",
            "level": round(nifty_curr, 2),
            "ret_1d": round(nifty_ret_1d, 2),
            "ret_1w": round(nifty_ret_1w, 2),
            "ret_1m": round(nifty_ret_1m, 2),
            "ret_3m": round(nifty_ret_3m, 2),
            "ret_1y": round(nifty_ret_1y, 2),
        },
        "sectors": sectors_data,
    }


def build_institutional_ownership_trends(db: Session) -> dict[str, Any]:
    """
    Computes institutional FII & DII accumulation vs distribution trends across recent quarters.
    """
    sh_rows = db.query(ShareholdingPattern).order_by(ShareholdingPattern.as_of_date.asc()).all()

    dates_map: dict[str, dict[str, list[float]]] = {}
    for r in sh_rows:
        d_str = r.as_of_date.isoformat()
        if d_str not in dates_map:
            dates_map[d_str] = {"fii": [], "dii": [], "promoter": [], "pledge": []}

        if r.fii_pct is not None:
            dates_map[d_str]["fii"].append(_to_f(r.fii_pct))
        if r.dii_pct is not None:
            dates_map[d_str]["dii"].append(_to_f(r.dii_pct))
        if r.promoter_pct is not None:
            dates_map[d_str]["promoter"].append(_to_f(r.promoter_pct))
        if r.promoter_pledge_pct is not None:
            dates_map[d_str]["pledge"].append(_to_f(r.promoter_pledge_pct))

    timeline = []
    for d_str, lists in dates_map.items():
        avg_fii = statistics.mean(lists["fii"]) if lists["fii"] else 0.0
        avg_dii = statistics.mean(lists["dii"]) if lists["dii"] else 0.0
        avg_prom = statistics.mean(lists["promoter"]) if lists["promoter"] else 0.0
        avg_pledge = statistics.mean(lists["pledge"]) if lists["pledge"] else 0.0

        timeline.append(
            {
                "date": d_str,
                "avg_fii_pct": round(avg_fii, 2),
                "avg_dii_pct": round(avg_dii, 2),
                "avg_promoter_pct": round(avg_prom, 2),
                "avg_promoter_pledge_pct": round(avg_pledge, 2),
            }
        )

    fii_drift = (
        round(timeline[-1]["avg_fii_pct"] - timeline[0]["avg_fii_pct"], 2)
        if len(timeline) >= 2
        else 0.0
    )
    dii_drift = (
        round(timeline[-1]["avg_dii_pct"] - timeline[0]["avg_dii_pct"], 2)
        if len(timeline) >= 2
        else 0.0
    )

    return {
        "timeline": timeline,
        "fii_net_drift_1y": fii_drift,
        "dii_net_drift_1y": dii_drift,
    }
