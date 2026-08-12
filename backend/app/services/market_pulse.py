"""
Home page data -- BUILD_PLAN.md Prompt 6.

Two sources, deliberately different:

- **Heatmap and gainers/losers** are derived from the screener's existing
  Redis snapshot (`screener/snapshot.py`), which already holds symbol,
  name, sector, close and prev_close for every Nifty 100 constituent and
  is rebuilt after each ingestion run. Issuing a second set of
  latest-price-per-symbol queries for the home page would duplicate the
  most expensive query in the codebase to produce identical numbers, and
  would let the two surfaces disagree with each other.

- **Market Pulse** (trending, shockers, most-active, 52-week) reads
  `market_pulse.snapshot_cache`, which as of migration c3d9e15a7b84 holds
  only allowlist-parsed payloads. This module therefore does **no**
  filtering of its own: rule 2 requires stripping before storage, and
  re-filtering here would imply the stored data can't be trusted, which
  is the denylist mindset the rule exists to prevent.

Day change is computed here rather than read from a stored field because
nothing stores it -- `percent_change` on the IndianAPI payloads is the
vendor's own figure for a different point in time, and mixing the two
would produce a heatmap that disagrees with the company page's Delta.
"""

from __future__ import annotations

import datetime as dt

from sqlalchemy.orm import Session

from app.models.content import IpoData, NewsArticle
from app.models.market_pulse import Commodity, SnapshotCache

# Deliberately small: the home page shows leaders, not a ranking of
# everything. The full list is the screener's job.
MOVERS_LIMIT = 10

# Briefing sizing. Short enough to read standing up -- a home page
# briefing that needs scrolling is a news site, and this isn't one.
BRIEFING_WINDOW_DAYS = 3
BRIEFING_MARKET_LIMIT = 5
BRIEFING_COMPANY_LIMIT = 5


def _day_change_pct(close: object, prev_close: object) -> float | None:
    """
    None (not 0.0) whenever the change can't be computed -- a missing
    price must not render as a flat grey tile that looks like "unchanged".
    """
    if not isinstance(close, int | float) or not isinstance(prev_close, int | float):
        return None
    if prev_close == 0:
        return None
    return (close - prev_close) / prev_close * 100


def build_heatmap(snapshot_rows: list[dict]) -> list[dict]:
    """
    One tile per Nifty 100 constituent. Companies whose day change can't
    be computed are still returned, with `day_change_pct: None`, so the
    UI can render them as explicitly unknown rather than dropping them
    and quietly showing 97 tiles where 100 are expected.
    """
    tiles = []
    for row in snapshot_rows:
        tiles.append(
            {
                "symbol": row.get("symbol"),
                "name": row.get("name"),
                "sector": row.get("sector"),
                "close": row.get("close"),
                "day_change_pct": _day_change_pct(row.get("close"), row.get("prev_close")),
                "market_cap": row.get("market_cap"),
            }
        )
    return tiles


def build_movers(snapshot_rows: list[dict], limit: int = MOVERS_LIMIT) -> dict:
    """
    Top gainers and losers by day change, computed from our own prices.

    Rows without a computable change are excluded from both lists rather
    than sorted as zero -- an unknown mover is not a flat one, and
    treating it as such would put unpriced companies in the middle of a
    leaderboard.
    """
    ranked = [
        {
            "symbol": row.get("symbol"),
            "name": row.get("name"),
            "close": row.get("close"),
            "day_change_pct": change,
        }
        for row in snapshot_rows
        if (change := _day_change_pct(row.get("close"), row.get("prev_close"))) is not None
    ]
    # Every row in `ranked` was built with a non-None change (the
    # walrus filter above), but the dict's value type is wider than
    # that. float() states the invariant instead of asserting it.
    ranked.sort(key=lambda r: float(r["day_change_pct"] or 0.0), reverse=True)

    return {
        "gainers": ranked[:limit],
        # Slice from the tail and reverse, so losers read worst-first
        # rather than "least bad first".
        "losers": list(reversed(ranked[-limit:])) if ranked else [],
        "ranked_from": len(ranked),
        "total": len(snapshot_rows),
    }


def build_market_pulse(db: Session) -> dict:
    """
    The cached market-wide endpoints, as stored. No filtering here by
    design -- see the module docstring.

    Each section reports its own `refreshed_at` rather than one timestamp
    for the whole page: these endpoints are ingested in one job but can
    individually fail, so a single timestamp would overstate the
    freshness of a section that didn't update.
    """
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
    """
    Upcoming and listed IPOs, split by the stored `status` -- the
    vendor's own field, rather than a status derived here from partial
    dates, which would disagree with it at the edges.

    Only the columns `content.ipo_data` actually has are returned.
    `parse_ipo_item` extracts more from /ipo (issue_price, listing_price,
    listing_gains, listing_date, is_sme) than the table stores -- the
    ingestion job folds min/max into `price_band` and drops the rest. So
    listing gains can't be shown yet without a schema change; the IPO
    section is scoped to what's real rather than to what the parser
    happens to return.
    """
    rows = db.query(IpoData).order_by(IpoData.company_name.asc()).all()
    upcoming: list[dict] = []
    listed: list[dict] = []
    for row in rows:
        item = {
            "company_name": row.company_name,
            # Null unless the company is already in core.companies, so the
            # UI links only where a real company page exists.
            "symbol": row.symbol,
            "status": row.status,
            "price_band": row.price_band,
            "issue_size": row.issue_size,
            "open_date": row.open_date.isoformat() if row.open_date else None,
            "close_date": row.close_date.isoformat() if row.close_date else None,
        }
        (upcoming if (row.status or "").lower() == "upcoming" else listed).append(item)

    return {"upcoming": upcoming, "listed": listed}


def _article(row: NewsArticle) -> dict:
    return {
        "symbol": row.symbol,
        "title": row.title,
        "summary": row.summary,
        "published_at": row.published_at.isoformat(),
        "source_name": row.source_name,
        "source_url": row.source_url,
    }


def build_briefing(db: Session, now: dt.datetime | None = None) -> dict:
    """
    The market-wide briefing atop the home page -- BUILD_PLAN Prompt 7.

    **Ordered by recency and nothing else.** "Most relevant" is the words
    BUILD_PLAN uses, and the temptation is to rank by some importance or
    sentiment score. Every such score would be an editorial opinion about
    securities dressed as arithmetic, which is exactly what this product
    must not emit. Recency is a fact about an article; relevance is a
    judgement about a stock.

    Market-wide items (`symbol IS NULL`, from /news) and company items are
    returned as separate lists rather than interleaved, so the page can
    label them honestly instead of implying a single ranked feed. Company
    items are capped at one per symbol: without that, one company having a
    busy day would fill the whole briefing.

    If nothing was published inside the window, the most recent items are
    returned anyway with `stale: True` and their real dates. An empty
    briefing looks like a broken page; a briefing that says "the latest we
    have is from Thursday" is just true.
    """
    now = now or dt.datetime.now(dt.UTC)
    cutoff = now - dt.timedelta(days=BRIEFING_WINDOW_DAYS)

    def _recent(market_wide: bool, since: dt.datetime | None) -> list[NewsArticle]:
        query = db.query(NewsArticle)
        query = (
            query.filter(NewsArticle.symbol.is_(None))
            if market_wide
            else query.filter(NewsArticle.symbol.is_not(None))
        )
        if since is not None:
            query = query.filter(NewsArticle.published_at >= since)
        limit = BRIEFING_MARKET_LIMIT if market_wide else BRIEFING_COMPANY_LIMIT * 4
        return query.order_by(NewsArticle.published_at.desc()).limit(limit).all()

    market_rows = _recent(True, cutoff)
    company_rows = _recent(False, cutoff)
    stale = False
    if not market_rows and not company_rows:
        market_rows = _recent(True, None)
        company_rows = _recent(False, None)
        stale = bool(market_rows or company_rows)

    # One article per company, newest kept, so a single busy stock can't
    # crowd out the rest of the market.
    seen: set[str] = set()
    company: list[dict] = []
    for row in company_rows:
        # Nullable column; the query excludes nulls, but without this a
        # loosened filter would let every market-wide item collapse into
        # one "company" bucket.
        if row.symbol is None:
            continue
        if row.symbol in seen or len(company) >= BRIEFING_COMPANY_LIMIT:
            continue
        seen.add(row.symbol)
        company.append(_article(row))

    market = [_article(row) for row in market_rows]
    published = [a["published_at"] for a in market + company]

    return {
        "market": market,
        "company": company,
        "window_days": BRIEFING_WINDOW_DAYS,
        # Lets the page say how old this is rather than presenting
        # week-old headlines as this morning's.
        "newest_published_at": max(published) if published else None,
        "stale": stale,
    }


def build_commodities(db: Session) -> list[dict]:
    """
    Every real contract per commodity, grouped by symbol.

    A single commodity_symbol (e.g. "GOLDTEN") has multiple real rows
    per ingestion run -- different futures contracts/expiries, all
    written with the same timestamp. Previously this kept one
    arbitrarily-picked row per symbol and silently dropped the rest;
    now every contract for the latest ingestion run is kept, ordered by
    expiry_date (nulls last -- a handful of items don't carry a
    parseable expiry).
    """
    latest_run: dict[str, dt.datetime] = {}
    rows = db.query(Commodity).order_by(Commodity.commodity_symbol).all()
    for row in rows:
        current = latest_run.get(row.commodity_symbol)
        if current is None or row.timestamp > current:
            latest_run[row.commodity_symbol] = row.timestamp

    grouped: dict[str, list[Commodity]] = {}
    for row in rows:
        if row.timestamp != latest_run[row.commodity_symbol]:
            continue  # superseded by a later ingestion run
        grouped.setdefault(row.commodity_symbol, []).append(row)

    return [
        {
            "symbol": symbol,
            "contracts": [
                {
                    "price": float(row.price) if row.price is not None else None,
                    "volume": row.volume,
                    "expiry_date": row.expiry_date.isoformat() if row.expiry_date else None,
                    "as_of": row.timestamp.isoformat(),
                }
                for row in sorted(contracts, key=lambda c: (c.expiry_date is None, c.expiry_date))
            ],
        }
        for symbol, contracts in sorted(grouped.items())
    ]
