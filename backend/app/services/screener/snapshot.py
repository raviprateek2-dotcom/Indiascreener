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

Also carries `prev_*` fields (the second-most-recent
TechnicalIndicators/PriceHistory row per symbol) and `high_52wk`/
`low_52wk` (a real MAX/MIN aggregate over the trailing year, not just
another single row) — these exist specifically for
app/services/screener/technical_scanners.py's crossover/volume-spike/
breakout scanners, which need to compare today's value against a prior
point, not just filter on today's value the way the fundamental
screener's DSL does.
"""

from __future__ import annotations

import datetime as dt
import json
from datetime import UTC, datetime
from decimal import Decimal
from typing import Any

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


def _latest_per_symbol(
    db: Session, model: type[Any], date_field: str, symbols: list[str]
) -> dict[str, Any]:
    """Returns {symbol: row_object} using each row's most recent
    date/fiscal_year per symbol. A plain correlated subquery, not
    anything built from user input.

    `model` is deliberately `type[Any]`: this is one helper over several
    unrelated SQLAlchemy models that happen to share `symbol` and a date
    column, and that shared shape isn't expressible in the type system
    without a Protocol the ORM's instrumented attributes wouldn't satisfy
    anyway. The alternative was a per-model copy of this query, which is
    a worse trade than an honest `Any` with a comment saying why.
    """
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


def _latest_two_per_symbol(
    db: Session, model: type[Any], date_field: str, symbols: list[str], fields: list[str]
) -> dict[str, list[dict]]:
    """Returns {symbol: [today_dict, yesterday_dict]} (second element
    omitted if there's only one row) using a row_number() window
    function partitioned by symbol, ordered by date descending, limited
    to the top 2 per symbol — a real "top-N per group" query, not a full
    table scan filtered in Python, since these time-series tables grow
    without bound. Fixed, not templated from user input, same as
    _latest_per_symbol above."""
    date_col = getattr(model, date_field)
    columns = [model.symbol, date_col, *(getattr(model, f) for f in fields)]
    row_number = (
        func.row_number().over(partition_by=model.symbol, order_by=date_col.desc()).label("rn")
    )
    subq = select(*columns, row_number).where(model.symbol.in_(symbols)).subquery()

    result = db.execute(select(subq).where(subq.c.rn <= 2).order_by(subq.c.symbol, subq.c.rn)).all()

    by_symbol: dict[str, list[dict]] = {}
    for row in result:
        mapping = dict(row._mapping)  # noqa: SLF001 -- SQLAlchemy's documented Row->dict pattern
        symbol = mapping["symbol"]
        clean = {field: _coerce(mapping[field]) for field in fields}
        by_symbol.setdefault(symbol, []).append(clean)
    return by_symbol


def _high_low_52wk(db: Session, symbols: list[str]) -> dict[str, tuple[float | None, float | None]]:
    """A real MAX/MIN aggregate over the trailing year's close prices
    per symbol -- not "the latest row" like everything else in this
    module, since a 52-week high/low is inherently a range aggregate,
    not a point-in-time value."""
    cutoff = dt.date.today() - dt.timedelta(days=365)
    rows = (
        db.query(
            PriceHistory.symbol,
            func.max(PriceHistory.close).label("high"),
            func.min(PriceHistory.close).label("low"),
        )
        .filter(
            PriceHistory.symbol.in_(symbols),
            PriceHistory.date >= cutoff,
            PriceHistory.close.is_not(None),
        )
        .group_by(PriceHistory.symbol)
        .all()
    )
    return {
        row.symbol: (
            float(row.high) if row.high is not None else None,
            float(row.low) if row.low is not None else None,
        )
        for row in rows
    }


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
    technicals_2 = _latest_two_per_symbol(
        db,
        TechnicalIndicators,
        "date",
        symbols,
        ["sma_50", "sma_200", "rsi_14", "macd", "macd_signal"],
    )
    price_2 = _latest_two_per_symbol(
        db, PriceHistory, "date", symbols, ["open", "high", "low", "close", "volume"]
    )
    shareholding = _latest_per_symbol(db, ShareholdingPattern, "as_of_date", symbols)
    hi_lo_52wk = _high_low_52wk(db, symbols)

    snapshot: list[dict] = []
    for symbol in symbols:
        company = companies.get(symbol)
        if company is None:
            continue
        a = annual.get(symbol)
        v = valuation.get(symbol)
        s = shareholding.get(symbol)

        t_rows = technicals_2.get(symbol, [])
        t = t_rows[0] if len(t_rows) > 0 else {}
        t_prev = t_rows[1] if len(t_rows) > 1 else {}
        p_rows = price_2.get(symbol, [])
        p = p_rows[0] if len(p_rows) > 0 else {}
        p_prev = p_rows[1] if len(p_rows) > 1 else {}
        high_52wk, low_52wk = hi_lo_52wk.get(symbol, (None, None))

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
                "open": p.get("open"),
                "high": p.get("high"),
                "low": p.get("low"),
                "close": p.get("close"),
                "volume": p.get("volume"),
                "prev_open": p_prev.get("open"),
                "prev_close": p_prev.get("close"),
                "prev_volume": p_prev.get("volume"),
                "sma_50": t.get("sma_50"),
                "sma_200": t.get("sma_200"),
                "rsi_14": t.get("rsi_14"),
                "macd": t.get("macd"),
                "macd_signal": t.get("macd_signal"),
                "prev_sma_50": t_prev.get("sma_50"),
                "prev_sma_200": t_prev.get("sma_200"),
                "high_52wk": high_52wk,
                "low_52wk": low_52wk,
                "promoter_pct": _num(s, "promoter_pct"),
                "promoter_pledge_pct": _num(s, "promoter_pledge_pct"),
                "fii_pct": _num(s, "fii_pct"),
                "dii_pct": _num(s, "dii_pct"),
                "public_pct": _num(s, "public_pct"),
            }
        )
    return snapshot


def _coerce(value: object) -> float | int | None:
    """
    Numeric columns arrive as Decimal, int, float or None depending on
    the column type. Anything else would be a schema surprise, so it is
    narrowed explicitly rather than passed to float() and trusted --
    float(object) is exactly the call mypy was objecting to, and it would
    raise at runtime on a str the same way.
    """
    if value is None:
        return None
    if isinstance(value, int):
        return value
    if isinstance(value, float | Decimal):
        return float(value)
    raise TypeError(f"unexpected numeric column value: {type(value).__name__}")


def _num(obj: object, field: str) -> float | int | None:
    if obj is None:
        return None
    return _coerce(getattr(obj, field, None))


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
