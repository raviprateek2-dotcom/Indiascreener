"""
Home page and Market Intelligence services -- Indiscreener Next-Gen Platform.

Provides high-performance aggregations and structured data services:
1. Index Benchmark Intelligence Deck (Nifty 50, Next 50, Midcap 150, Smallcap 250, Nifty 500)
2. Real-time Market Breadth & Sentiment Visualizer (Advance/Decline, DMA health, 52W extremes)
3. 500-Stock Heatmap & Treemap 2.0 with Index and Sector filtering
4. Cap-Tier Badged Market Movers (Large / Mid / Small)
5. Vendor snapshot cache for Trending, Volume Shockers, Most Active, 52W High/Lows
6. IPO tracker, news briefing, commodities
"""

from __future__ import annotations

import datetime as dt
from typing import Any

from sqlalchemy import desc, func, select
from sqlalchemy.orm import Session

from app.models.content import IpoData, NewsArticle
from app.models.market_data import IndexHistory
from app.models.market_pulse import Commodity, SnapshotCache

MOVERS_LIMIT = 10
BRIEFING_WINDOW_DAYS = 3
BRIEFING_MARKET_LIMIT = 5
BRIEFING_COMPANY_LIMIT = 5

INDEX_DISPLAY_NAMES = {
    "NIFTY50": "Nifty 50",
    "NIFTYNEXT50": "Nifty Next 50",
    "NIFTY100": "Nifty 100",
    "NIFTYMIDCAP150": "Nifty Midcap 150",
    "NIFTYSMALLCAP250": "Nifty Smallcap 250",
    "NIFTY500": "Nifty 500",
    "NIFTY_BANK": "Nifty Bank",
    "NIFTY_IT": "Nifty IT",
    "NIFTY_AUTO": "Nifty Auto",
    "NIFTY_PHARMA": "Nifty Pharma",
    "NIFTY_FMCG": "Nifty FMCG",
    "NIFTY_METAL": "Nifty Metal",
    "NIFTY_REALTY": "Nifty Realty",
    "NIFTY_ENERGY": "Nifty Energy",
    "NIFTY_PSU_BANK": "Nifty PSU Bank",
    "NIFTY_FIN_SERVICE": "Nifty Fin Services",
}


def _day_change_pct(close: object, prev_close: object) -> float | None:
    if not isinstance(close, int | float) or not isinstance(prev_close, int | float):
        return None
    if prev_close == 0:
        return None
    return (close - prev_close) / prev_close * 100.0


def build_market_indices(db: Session, snapshot_rows: list[dict]) -> dict[str, Any]:
    """
    Computes live level, day change, % change, 7-day sparkline, intraday high/low,
    and constituent advance/decline distribution for all benchmark and sectoral indices.
    """
    # Fetch historical daily closes for indices from IndexHistory
    hist_rows = (
        db.query(IndexHistory).order_by(IndexHistory.index_name, desc(IndexHistory.date)).all()
    )

    index_series: dict[str, list[float]] = {}
    for row in hist_rows:
        if row.close is not None:
            index_series.setdefault(row.index_name, []).append(float(row.close))

    # Compute per-index advance / decline from snapshot rows
    index_constituents: dict[str, list[dict]] = {}
    for r in snapshot_rows:
        for idx_code in r.get("indices", []):
            index_constituents.setdefault(idx_code, []).append(r)

    benchmarks = []
    sectorals = []

    # Get benchmark Nifty 500 return for relative strength calculation
    nifty500_series = index_series.get("NIFTY500", [])
    nifty500_ret = 0.0
    if len(nifty500_series) >= 2 and nifty500_series[1] > 0:
        nifty500_ret = (nifty500_series[0] - nifty500_series[1]) / nifty500_series[1] * 100.0

    for idx_name, display_name in INDEX_DISPLAY_NAMES.items():
        closes = index_series.get(idx_name, [])
        if not closes:
            continue

        curr_close = closes[0]
        prev_close = closes[1] if len(closes) > 1 else curr_close
        chg = curr_close - prev_close
        pct_chg = (chg / prev_close * 100.0) if prev_close > 0 else 0.0
        sparkline = list(reversed(closes[:7]))  # chronological 7 days

        # High/Low over recent days
        high_val = max(closes[:7]) if closes else curr_close
        low_val = min(closes[:7]) if closes else curr_close

        constituents = index_constituents.get(idx_name, [])
        advances = 0
        declines = 0
        for c in constituents:
            chg_p = _day_change_pct(c.get("close"), c.get("prev_close"))
            if chg_p is not None:
                if chg_p > 0.0:
                    advances += 1
                elif chg_p < 0.0:
                    declines += 1
        unchanged = max(0, len(constituents) - (advances + declines))

        # Relative Strength vs Nifty 500
        rs_vs_nifty500 = pct_chg - nifty500_ret

        item = {
            "index_name": idx_name,
            "display_name": display_name,
            "level": round(curr_close, 2),
            "change": round(chg, 2),
            "pct_change": round(pct_chg, 2),
            "high": round(high_val, 2),
            "low": round(low_val, 2),
            "sparkline": [round(c, 2) for c in sparkline],
            "advances": advances,
            "declines": declines,
            "unchanged": unchanged,
            "constituent_count": len(constituents),
            "rs_vs_nifty500": round(rs_vs_nifty500, 2),
            "is_outperforming": rs_vs_nifty500 >= 0.0,
        }

        benchmark_names = {
            "NIFTY50",
            "NIFTYNEXT50",
            "NIFTY100",
            "NIFTYMIDCAP150",
            "NIFTYSMALLCAP250",
            "NIFTY500",
        }
        if idx_name in benchmark_names:
            benchmarks.append(item)
        else:
            sectorals.append(item)

    # Sort sectorals by relative strength descending (top leaders first)
    sectorals.sort(key=lambda s: s["rs_vs_nifty500"], reverse=True)

    return {
        "benchmarks": benchmarks,
        "sectorals": sectorals,
        "nifty500_ret": round(nifty500_ret, 2),
    }


def build_market_breadth(snapshot_rows: list[dict]) -> dict[str, Any]:
    """
    Institutional Market Breadth & Health Meter across the 500 Nifty Universe.
    """
    total = len(snapshot_rows)
    if total == 0:
        return {
            "total_stocks": 0,
            "advances": 0,
            "declines": 0,
            "unchanged": 0,
            "advance_decline_ratio": 1.0,
            "pct_above_20_dma": 50.0,
            "pct_above_50_dma": 50.0,
            "pct_above_200_dma": 50.0,
            "high_52wk_count": 0,
            "low_52wk_count": 0,
            "sentiment_label": "Neutral",
        }

    advances = 0
    declines = 0
    unchanged = 0
    above_20 = 0
    above_50 = 0
    above_200 = 0
    high_52wk_count = 0
    low_52wk_count = 0

    for r in snapshot_rows:
        close = r.get("close")
        prev = r.get("prev_close")
        chg = _day_change_pct(close, prev)
        if chg is not None:
            if chg > 0.0:
                advances += 1
            elif chg < 0.0:
                declines += 1
            else:
                unchanged += 1
        else:
            unchanged += 1

        # Moving Average Breadth
        if close is not None:
            ema_20 = r.get("ema_20") or r.get("sma_50")
            sma_50 = r.get("sma_50")
            sma_200 = r.get("sma_200")

            if ema_20 and close >= ema_20:
                above_20 += 1
            if sma_50 and close >= sma_50:
                above_50 += 1
            if sma_200 and close >= sma_200:
                above_200 += 1

        # 52-Week Highs vs Lows (within 2% of 52W high or within 2% of 52W low)
        h_dist = r.get("high_52wk_distance")
        if h_dist is not None:
            if h_dist >= -2.0:
                high_52wk_count += 1
            elif h_dist <= -35.0:
                low_52wk_count += 1

    pct_above_20 = round((above_20 / total) * 100.0, 1)
    pct_above_50 = round((above_50 / total) * 100.0, 1)
    pct_above_200 = round((above_200 / total) * 100.0, 1)
    ad_ratio = round((advances / declines), 2) if declines > 0 else float(advances)

    if pct_above_50 >= 65.0 and ad_ratio >= 1.5:
        sentiment = "Strongly Bullish"
    elif pct_above_50 >= 50.0:
        sentiment = "Mildly Bullish"
    elif pct_above_50 >= 38.0:
        sentiment = "Neutral / Consolidating"
    else:
        sentiment = "Bearish"

    return {
        "total_stocks": total,
        "advances": advances,
        "declines": declines,
        "unchanged": unchanged,
        "advance_decline_ratio": ad_ratio,
        "pct_above_20_dma": pct_above_20,
        "pct_above_50_dma": pct_above_50,
        "pct_above_200_dma": pct_above_200,
        "high_52wk_count": high_52wk_count,
        "low_52wk_count": low_52wk_count,
        "sentiment_label": sentiment,
    }


def build_heatmap(
    snapshot_rows: list[dict],
    index_filter: str | None = None,
    sector_filter: str | None = None,
) -> list[dict]:
    """
    Builds rich tiles for Heatmap & Treemap 2.0, supporting index and sector filters.
    """
    tiles = []
    for row in snapshot_rows:
        # Index filtering
        if index_filter and index_filter.upper() != "ALL":
            row_indices = row.get("indices", [])
            if index_filter.upper() not in [idx.upper() for idx in row_indices]:
                continue

        # Sector filtering
        if sector_filter and sector_filter.lower() != "all":
            if (row.get("sector") or "").lower() != sector_filter.lower():
                continue

        close_val = row.get("close")
        prev_val = row.get("prev_close")
        chg_pct = _day_change_pct(close_val, prev_val)

        tiles.append(
            {
                "symbol": row.get("symbol"),
                "name": row.get("name"),
                "sector": row.get("sector"),
                "cap_tier": row.get("cap_tier", "Mid Cap"),
                "close": close_val,
                "prev_close": prev_val,
                "day_change_pct": chg_pct,
                "market_cap": row.get("market_cap"),
                "pe": row.get("pe"),
                "ptb": row.get("ptb"),
                "high_52wk_distance": row.get("high_52wk_distance"),
                "rsi_14": row.get("rsi_14"),
                "volume": row.get("volume"),
                "indices": row.get("indices", []),
            }
        )
    return tiles


def build_movers(
    snapshot_rows: list[dict],
    cap_tier: str | None = None,
    limit: int = MOVERS_LIMIT,
) -> dict:
    """
    Top gainers and losers with Market-Cap Tier Badging & Filtering.
    """
    filtered_rows = snapshot_rows
    if cap_tier and cap_tier.lower() in ["large", "mid", "small"]:
        tier_target = f"{cap_tier.capitalize()} Cap"
        filtered_rows = [r for r in snapshot_rows if r.get("cap_tier") == tier_target]

    ranked = [
        {
            "symbol": row.get("symbol"),
            "name": row.get("name"),
            "sector": row.get("sector"),
            "cap_tier": row.get("cap_tier", "Mid Cap"),
            "close": row.get("close"),
            "day_change_pct": round(change, 2),
            "volume": row.get("volume"),
        }
        for row in filtered_rows
        if (change := _day_change_pct(row.get("close"), row.get("prev_close"))) is not None
    ]

    ranked.sort(key=lambda r: float(r["day_change_pct"] or 0.0), reverse=True)

    return {
        "gainers": ranked[:limit],
        "losers": list(reversed(ranked[-limit:])) if ranked else [],
        "ranked_from": len(ranked),
        "total": len(filtered_rows),
        "cap_tier": cap_tier or "all",
    }


def build_market_pulse(db: Session) -> dict:
    rows = {row.type: row for row in db.query(SnapshotCache).all()}

    def section(cache_type: str) -> dict:
        row = rows.get(cache_type)
        if row is None:
            return {"available": False, "refreshed_at": None, "data": None}
        return {
            "available": True,
            "refreshed_at": row.refreshed_at.isoformat(),
            "data": row.data_json,
        }

    return {
        "trending": section("trending"),
        "shockers": section("shockers"),
        "most_active_nse": section("most_active_nse"),
        "most_active_bse": section("most_active_bse"),
        "high_low_52wk": section("52wk_hilo"),
    }


def build_ipos(db: Session) -> dict:
    upcoming = (
        db.query(IpoData)
        .filter(IpoData.status == "upcoming")
        .order_by(IpoData.open_date.asc().nulls_last())
        .limit(10)
        .all()
    )
    current = (
        db.query(IpoData)
        .filter(IpoData.status == "current")
        .order_by(IpoData.close_date.asc().nulls_last())
        .limit(10)
        .all()
    )
    listed = (
        db.query(IpoData)
        .filter(IpoData.status == "listed")
        .order_by(IpoData.close_date.desc().nulls_last())
        .limit(10)
        .all()
    )

    def _row(ipo: IpoData) -> dict:
        return {
            "company_name": ipo.company_name,
            "symbol": ipo.symbol,
            "status": ipo.status,
            "price_band": ipo.price_band,
            "issue_size": ipo.issue_size,
            "open_date": ipo.open_date.isoformat() if ipo.open_date else None,
            "close_date": ipo.close_date.isoformat() if ipo.close_date else None,
        }

    return {
        "upcoming": [_row(x) for x in upcoming],
        "current": [_row(x) for x in current],
        "listed": [_row(x) for x in listed],
    }


def build_briefing(db: Session, *, now: dt.datetime | None = None) -> dict:
    reference = now or dt.datetime.now(dt.UTC)
    cutoff = reference - dt.timedelta(days=BRIEFING_WINDOW_DAYS)

    market_news = (
        db.query(NewsArticle)
        .filter(NewsArticle.symbol.is_(None), NewsArticle.published_at >= cutoff)
        .order_by(NewsArticle.published_at.desc())
        .limit(BRIEFING_MARKET_LIMIT)
        .all()
    )

    company_candidates = (
        db.query(NewsArticle)
        .filter(NewsArticle.symbol.is_not(None), NewsArticle.published_at >= cutoff)
        .order_by(NewsArticle.published_at.desc())
        .all()
    )
    seen_symbols: set[str] = set()
    company_news: list[NewsArticle] = []
    for art in company_candidates:
        if art.symbol in seen_symbols:
            continue
        seen_symbols.add(art.symbol)
        company_news.append(art)
        if len(company_news) >= BRIEFING_COMPANY_LIMIT:
            break

    all_articles = market_news + company_news
    stale = len(all_articles) == 0

    if stale:
        market_news = (
            db.query(NewsArticle)
            .filter(NewsArticle.symbol.is_(None))
            .order_by(NewsArticle.published_at.desc())
            .limit(BRIEFING_MARKET_LIMIT)
            .all()
        )
        company_candidates = (
            db.query(NewsArticle)
            .filter(NewsArticle.symbol.is_not(None))
            .order_by(NewsArticle.published_at.desc())
            .all()
        )
        seen_symbols = set()
        company_news = []
        for art in company_candidates:
            if art.symbol in seen_symbols:
                continue
            seen_symbols.add(art.symbol)
            company_news.append(art)
            if len(company_news) >= BRIEFING_COMPANY_LIMIT:
                break
        all_articles = market_news + company_news

    def _article(art: NewsArticle) -> dict:
        return {
            "symbol": art.symbol,
            "title": art.title,
            "summary": art.summary,
            "published_at": art.published_at.isoformat() if art.published_at else "",
            "source_name": art.source_name or "Financial Express",
            "source_url": art.source_url or "",
        }

    newest = max(
        (a.published_at for a in all_articles if a.published_at),
        default=None,
    )

    return {
        "market": [_article(a) for a in market_news],
        "company": [_article(a) for a in company_news],
        "window_days": BRIEFING_WINDOW_DAYS,
        "newest_published_at": newest.isoformat() if newest else None,
        "stale": stale,
    }


def build_commodities(db: Session) -> dict:
    """One contract per (commodity_symbol, expiry_date) -- different
    expiry_date values are genuinely different futures contracts sharing
    one symbol (see Commodity.expiry_date's own docstring) and are kept
    separate, but ingest_commodities is a plain INSERT with no upsert or
    unique constraint, so every ingestion run adds a fresh row for the
    same real contract. Without this row_number() filter, a contract
    re-ingested daily would accumulate one duplicate "contract" entry
    per day forever."""
    row_number = (
        func.row_number()
        .over(
            partition_by=(Commodity.commodity_symbol, Commodity.expiry_date),
            order_by=Commodity.timestamp.desc(),
        )
        .label("rn")
    )
    subq = select(Commodity.id, row_number).subquery()
    rows = (
        db.query(Commodity)
        .join(subq, Commodity.id == subq.c.id)
        .filter(subq.c.rn == 1)
        .order_by(Commodity.commodity_symbol, Commodity.expiry_date.asc().nulls_last())
        .all()
    )
    by_symbol: dict[str, list[dict]] = {}
    for r in rows:
        as_of_val = r.timestamp.isoformat() if r.timestamp else dt.datetime.now(dt.UTC).isoformat()
        contract = {
            "price": float(r.price) if r.price is not None else None,
            "volume": r.volume,
            "expiry_date": r.expiry_date.isoformat() if r.expiry_date else None,
            "as_of": as_of_val,
        }
        by_symbol.setdefault(r.commodity_symbol, []).append(contract)

    commodities = [{"symbol": sym, "contracts": contracts} for sym, contracts in by_symbol.items()]
    return {"commodities": commodities}
