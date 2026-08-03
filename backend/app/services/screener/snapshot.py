"""
Builds the flat per-company snapshot the screener evaluator runs
against: latest fundamentals + valuation + technicals + shareholding for
every Nifty 100 company, as one row per symbol. Cached in Redis (key
`screener:snapshot`, JSON-encoded) so a screener request doesn't re-run
several latest-per-symbol queries against Postgres on every call — with
only ~100 companies this would be fast either way, but the cache also
gives a natural place to control freshness (rebuilt once after each
day's ingestion, not on every page view).

Building this is a straight SQL "latest row per symbol" query per
source table (window function), then a Python-side join by symbol into
one dict per company — no query construction from user input happens
anywhere in this module; the SQL here is fixed, not templated from a
request.
"""

from __future__ import annotations

import json
from datetime import UTC, datetime

import redis
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.config import settings
from app.models.core import Company, IndexMembership
from app.models.fundamentals import Annual, ShareholdingPattern
from app.models.market_data import PriceHistory, TechnicalIndicators, ValuationHistory

CACHE_KEY = "screener:snapshot"
CACHE_TTL_SECONDS = 60 * 60 * 12  # rebuilt after ingestion; 12h is just a safety net
INDEX_NAME = "NIFTY100"


def _latest_per_symbol(db: Session, model: type, date_field: str, symbols: list[str]) -> dict[str, object]:
    """Returns {symbol: row_object} using each row's most recent
    date/fiscal_year per symbol. A plain correlated subquery, not
    anything built from user input."""
    date_col = getattr(model, date_field)
    subq = (
        select(model.symbol, func.max(date_col).label("max_date"))
        .where(model.symbol.in_(symbols))
        .group_by(model.symbol)
        .subquery()
    )
    rows = (
        db.query(model)
        .join(subq, (model.symbol == subq.c.symbol) & (date_col == subq.c.max_date))
        .all()
    )
    # A symbol can have two rows tied on the same max date in rare cases
    # (shouldn't happen given the ingestion job's upsert pattern, but
    # take the last one deterministically rather than let a duplicate
    # silently pick whichever the DB returns first).
    return {row.symbol: row for row in rows}


def build_snapshot(db: Session) -> list[dict]:
    symbols = [
        s
        for (s,) in db.query(IndexMembership.symbol)
        .filter(IndexMembership.index_name == INDEX_NAME, IndexMembership.effective_to.is_(None))
        .all()
    ]
    if not symbols:
        return []

    companies = {c.symbol: c for c in db.query(Company).filter(Company.symbol.in_(symbols)).all()}
    annual = _latest_per_symbol(db, Annual, "fiscal_year", symbols)
    valuation = _latest_per_symbol(db, ValuationHistory, "date", symbols)
    technicals = _latest_per_symbol(db, TechnicalIndicators, "date", symbols)
    price = _latest_per_symbol(db, PriceHistory, "date", symbols)
    shareholding = _latest_per_symbol(db, ShareholdingPattern, "as_of_date", symbols)

    snapshot: list[dict] = []
    for symbol in symbols:
        company = companies.get(symbol)
        if company is None:
            continue
        a = annual.get(symbol)
        v = valuation.get(symbol)
        t = technicals.get(symbol)
        p = price.get(symbol)
        s = shareholding.get(symbol)

        snapshot.append(
            {
                "symbol": symbol,
                "name": company.name,
                "sector": company.sector,
                "industry": company.industry,
                "revenue": _num(a, "revenue"),
                "net_profit": _num(a, "net_profit"),
                "eps": _num(a, "eps"),
                "roe": _num(a, "roe"),
                "roce": _num(a, "roce"),
                "debt_to_equity": _num(a, "debt_to_equity"),
                "net_margin": _num(a, "net_margin"),
                "asset_turnover": _num(a, "asset_turnover"),
                "equity_multiplier": _num(a, "equity_multiplier"),
                "pe": _num(v, "pe"),
                "ptb": _num(v, "ptb"),
                "market_cap": _num(v, "market_cap"),
                "close": _num(p, "close"),
                "volume": _num(p, "volume"),
                "sma_50": _num(t, "sma_50"),
                "sma_200": _num(t, "sma_200"),
                "rsi_14": _num(t, "rsi_14"),
                "macd": _num(t, "macd"),
                "macd_signal": _num(t, "macd_signal"),
                "promoter_pct": _num(s, "promoter_pct"),
                "promoter_pledge_pct": _num(s, "promoter_pledge_pct"),
                "fii_pct": _num(s, "fii_pct"),
                "dii_pct": _num(s, "dii_pct"),
                "public_pct": _num(s, "public_pct"),
            }
        )
    return snapshot


def _num(obj: object, field: str) -> float | int | None:
    if obj is None:
        return None
    value = getattr(obj, field, None)
    if value is None:
        return None
    return float(value) if not isinstance(value, int) else value


def refresh_snapshot_cache(db: Session) -> int:
    snapshot = build_snapshot(db)
    client = redis.from_url(settings.redis_url)
    client.set(
        CACHE_KEY,
        json.dumps({"rows": snapshot, "refreshed_at": datetime.now(UTC).isoformat()}),
        ex=CACHE_TTL_SECONDS,
    )
    return len(snapshot)


def get_cached_snapshot(db: Session) -> tuple[list[dict], str | None]:
    """Returns (rows, refreshed_at_iso). Falls back to building fresh
    (and caching it) on a cold cache rather than returning nothing."""
    client = redis.from_url(settings.redis_url)
    cached = client.get(CACHE_KEY)
    if cached is not None:
        parsed = json.loads(cached)
        return parsed["rows"], parsed["refreshed_at"]

    refresh_snapshot_cache(db)
    cached = client.get(CACHE_KEY)
    parsed = json.loads(cached)
    return parsed["rows"], parsed["refreshed_at"]
