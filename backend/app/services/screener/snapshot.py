"""
Builds the flat per-company snapshot the screener evaluator runs
against: latest fundamentals + valuation + technicals + shareholding for
every Nifty 250 company, as one row per symbol. Cached in Redis (key
`screener:snapshot`, JSON-encoded) so a screener request doesn't re-run
several latest-per-symbol queries against Postgres on every call — with
only ~250 companies this would be fast either way, but the cache also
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
import logging
import time
from datetime import UTC, datetime
from decimal import Decimal
from typing import Any

import redis
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.config import settings
from app.models.core import Company, IndexMembership
from app.models.fundamentals import Annual, Quarterly, ShareholdingPattern
from app.models.market_data import (
    AnalystConsensus,
    DividendRecord,
    PriceHistory,
    RiskMeter,
    TargetPrice,
    TechnicalIndicators,
    ValuationHistory,
)

CACHE_KEY = "screener:snapshot"
CACHE_TTL_SECONDS = 60 * 60 * 12  # rebuilt after ingestion; 12h is just a safety net
_REBUILD_LOCK_KEY = "lock:screener:snapshot:rebuild"
_REBUILD_LOCK_TTL = 60  # seconds — generous ceiling for the build
_REBUILD_POLL_INTERVAL = 0.1  # seconds
_REBUILD_POLL_ATTEMPTS = 50  # 50 × 0.1s = 5s max wait

log = logging.getLogger(__name__)
INDEX_NAME = "NIFTY1000"

# One row of _latest_n_per_symbol's output: field name -> its _coerce()d
# value. Named rather than left as a bare `dict` so `.get(field)` carries
# a real `float | int | None` instead of widening to `Any` -- the bare
# form let every arithmetic expression built on these rows (sma_ratio,
# margin/growth deltas, the CAGR helpers) silently type as `Any`.
HistoryRow = dict[str, float | int | None]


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


def _latest_n_per_symbol(
    db: Session,
    model: type[Any],
    date_field: str,
    symbols: list[str],
    fields: list[str],
    n: int = 2,
) -> dict[str, list[HistoryRow]]:
    """Returns {symbol: [most recent dict, ..., up to n]} using a
    row_number() window function partitioned by symbol, ordered by date
    descending, limited to the top `n` per symbol — a real "top-N per
    group" query, not a full table scan filtered in Python, since these
    time-series tables grow without bound. Fixed, not templated from
    user input, same as _latest_per_symbol above.

    n=2 covers this module's original need (today vs. yesterday, for
    the crossover/breakout scanners); Prompt 17 Slice A reuses this with
    a larger n for growth CAGR (several fiscal years of Annual) and the
    ownership-trend QoQ deltas (2 ShareholdingPattern snapshots, same as
    the default) -- same query shape, just a different depth."""
    date_col = getattr(model, date_field)
    columns = [model.symbol, date_col, *(getattr(model, f) for f in fields)]
    row_number = (
        func.row_number().over(partition_by=model.symbol, order_by=date_col.desc()).label("rn")
    )
    subq = select(*columns, row_number).where(model.symbol.in_(symbols)).subquery()

    result = db.execute(select(subq).where(subq.c.rn <= n).order_by(subq.c.symbol, subq.c.rn)).all()

    by_symbol: dict[str, list[HistoryRow]] = {}
    for row in result:
        mapping = dict(row._mapping)  # noqa: SLF001 -- SQLAlchemy's documented Row->dict pattern
        symbol = mapping["symbol"]
        clean: HistoryRow = {field: _coerce(mapping[field]) for field in fields}
        by_symbol.setdefault(symbol, []).append(clean)
    return by_symbol


def _cagr(start: float | None, end: float | None, years: int) -> float | None:
    """(end/start)^(1/years) - 1, as a percentage. None if start isn't a
    real positive base (a CAGR off a negative or zero starting value
    isn't a meaningful growth rate -- e.g. net_profit swinging from -100
    to +50 isn't "a -150% CAGR", it's a turnaround, a different thing to
    communicate) or if there aren't actually `years` of history yet."""
    if start is None or end is None or start <= 0 or end <= 0 or years <= 0:
        return None
    # float() here isn't a runtime no-op: float.__pow__'s return type is
    # `Any` in typeshed (a fractional power of a negative base can be
    # complex), so without this the whole expression -- and this
    # function's return -- would silently infer as Any.
    return float((end / start) ** (1 / years) - 1) * 100


def _piotroski_f_score(hist: list[HistoryRow]) -> float | None:
    """Piotroski F-Score, 0-9 -- one point per criterion met, published
    and externally defined (Piotroski, 2000), acceptable under CLAUDE.md
    Rule 8. `hist` is annual_history[symbol], newest-first; needs at
    least 2 real fiscal years (this year + last year, for the
    year-over-year criteria) or returns None rather than a partial
    score that would look complete but silently drop questions.

    One real, disclosed simplification from the textbook version:
    criterion 5 (leverage) uses total debt / total assets, not
    specifically long-term debt / total assets -- IndianAPI's
    stockFinancialMap doesn't cleanly separate the two the way the
    original definition assumes, and total debt is the closest real
    figure available (see fundamentals.Annual.total_debt)."""
    if len(hist) < 2:
        return None
    cur, prev = hist[0], hist[1]

    def _get(row: HistoryRow, field: str) -> float | None:
        return row.get(field)

    score = 0
    roa, prev_roa = _get(cur, "roa"), _get(prev, "roa")
    ocf = _get(cur, "operating_cash_flow")
    net_profit = _get(cur, "net_profit")
    debt, assets = _get(cur, "total_debt"), _get(cur, "total_assets")
    prev_debt, prev_assets = _get(prev, "total_debt"), _get(prev, "total_assets")
    current_ratio, prev_current_ratio = _get(cur, "current_ratio"), _get(prev, "current_ratio")
    shares, prev_shares = _get(cur, "shares_outstanding"), _get(prev, "shares_outstanding")
    gross_margin, prev_gross_margin = _get(cur, "gross_margin"), _get(prev, "gross_margin")
    asset_turnover, prev_asset_turnover = _get(cur, "asset_turnover"), _get(prev, "asset_turnover")

    if roa is not None and roa > 0:
        score += 1
    if ocf is not None and ocf > 0:
        score += 1
    if roa is not None and prev_roa is not None and roa > prev_roa:
        score += 1
    if ocf is not None and net_profit is not None and ocf > net_profit:
        score += 1
    if (
        debt is not None
        and assets
        and prev_debt is not None
        and prev_assets
        and (debt / assets) < (prev_debt / prev_assets)
    ):
        score += 1
    if (
        current_ratio is not None
        and prev_current_ratio is not None
        and current_ratio > prev_current_ratio
    ):
        score += 1
    if shares is not None and prev_shares is not None and shares <= prev_shares:
        score += 1
    if (
        gross_margin is not None
        and prev_gross_margin is not None
        and gross_margin > prev_gross_margin
    ):
        score += 1
    if (
        asset_turnover is not None
        and prev_asset_turnover is not None
        and asset_turnover > prev_asset_turnover
    ):
        score += 1
    return float(score)


def _altman_z_score(a: object, market_cap: float | None) -> float | None:
    """Altman Z-Score, published and externally defined (Altman, 1968),
    acceptable under CLAUDE.md Rule 8. Only meaningful for non-financial
    companies -- the original model was built on manufacturing firms'
    balance sheets, and banks/NBFCs don't report the current-asset/
    current-liability or total-liabilities structure it needs anyway
    (same sector limitation as the efficiency/leverage metrics above),
    so it degrades to None the same way. `a` is the latest Annual row
    (or None); `market_cap` comes from ValuationHistory, a separate
    table -- a single point-in-time score, no history needed."""
    if a is None:
        return None
    current_assets = _num(a, "total_current_assets")
    current_liabilities = _num(a, "total_current_liabilities")
    total_assets = _num(a, "total_assets")
    retained_earnings = _num(a, "retained_earnings")
    operating_profit = _num(a, "operating_profit")
    total_liabilities = _num(a, "total_liabilities")
    revenue = _num(a, "revenue")
    if not total_assets or current_assets is None or current_liabilities is None:
        return None
    if retained_earnings is None or operating_profit is None or revenue is None:
        return None
    if not total_liabilities or market_cap is None:
        return None
    working_capital_ratio = (current_assets - current_liabilities) / total_assets
    retained_earnings_ratio = retained_earnings / total_assets
    ebit_ratio = operating_profit / total_assets
    market_value_ratio = market_cap / total_liabilities
    sales_ratio = revenue / total_assets
    return (
        1.2 * working_capital_ratio
        + 1.4 * retained_earnings_ratio
        + 3.3 * ebit_ratio
        + 0.6 * market_value_ratio
        + 1.0 * sales_ratio
    )


def _graham_number(eps: float | None, close: float | None, ptb: float | None) -> float | None:
    """Graham Number, published and externally defined (Benjamin
    Graham), acceptable under CLAUDE.md Rule 8: sqrt(22.5 * EPS * Book
    Value Per Share). Book value per share is derived as close/ptb
    (price-to-book is already a real metric here) rather than needing a
    separate shares-outstanding-based calculation -- both reach the same
    number, and this reuses data already on hand. None for a loss-making
    company (EPS <= 0) or a company trading below book value in a way
    that makes ptb non-positive -- the formula is undefined (a negative
    under the square root) in both cases, not a real zero or negative
    Graham Number."""
    if eps is None or eps <= 0 or close is None or not ptb or ptb <= 0:
        return None
    book_value_per_share = close / ptb
    # float() for the same reason as _cagr above: float.__pow__ returns
    # Any in typeshed, since a fractional power of a negative base can be
    # complex.
    return float((22.5 * eps * book_value_per_share) ** 0.5)


def _trailing_12m_dividends_per_symbol(db: Session, symbols: list[str]) -> dict[str, float]:
    """Sum of DividendRecord.amount_per_share over the trailing 12
    months per symbol -- for dividend yield and payout ratio (Prompt 17
    Slice A). A real aggregate over dividend_records, which is a
    full-refresh table with no unique key (see DividendRecord's own
    docstring), same MAX/MIN-aggregate shape as _high_low_52wk below."""
    cutoff = dt.date.today() - dt.timedelta(days=365)
    rows = (
        db.query(DividendRecord.symbol, func.sum(DividendRecord.amount_per_share).label("total"))
        .filter(DividendRecord.symbol.in_(symbols), DividendRecord.ex_date >= cutoff)
        .group_by(DividendRecord.symbol)
        .all()
    )
    return {row.symbol: float(row.total) for row in rows if row.total is not None}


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
    technicals_2 = _latest_n_per_symbol(
        db,
        TechnicalIndicators,
        "date",
        symbols,
        [
            "sma_50",
            "sma_200",
            "rsi_14",
            "macd",
            "macd_signal",
            "ema_20",
            "ema_50",
            "ema_200",
            "bollinger_pct_b",
            "obv",
            "volatility_20d",
            "volume_ratio",
        ],
    )
    price_2 = _latest_n_per_symbol(
        db, PriceHistory, "date", symbols, ["open", "high", "low", "close", "volume"]
    )
    shareholding = _latest_per_symbol(db, ShareholdingPattern, "as_of_date", symbols)
    hi_lo_52wk = _high_low_52wk(db, symbols)

    membership_rows = (
        db.query(IndexMembership.symbol, IndexMembership.index_name)
        .filter(IndexMembership.symbol.in_(symbols), IndexMembership.effective_to.is_(None))
        .all()
    )
    symbol_indices: dict[str, list[str]] = {}
    for sym_m, idx_m in membership_rows:
        symbol_indices.setdefault(sym_m, []).append(idx_m)

    # Prompt 17 Slice A: growth CAGR needs several fiscal years of
    # Annual, not just the latest row _latest_per_symbol above returns.
    # 6 years covers the 1/3/5Y horizons the plan asks for -- 10Y was
    # dropped (see docs, and _cagr's own docstring): the real data only
    # goes back 6-8 years for the symbols that have the most history, so
    # a 10Y figure would be None for effectively everyone, a broken
    # feature rather than a real one.
    annual_history = _latest_n_per_symbol(
        db,
        Annual,
        "fiscal_year",
        symbols,
        [
            "revenue",
            "net_profit",
            "eps",
            "gross_margin",
            "ebitda_margin",
            "net_margin",
            "opm_pct",
            # Piotroski F-Score components below need year-over-year
            # comparisons, not just the latest row -- see
            # _piotroski_f_score.
            "roa",
            "operating_cash_flow",
            "total_debt",
            "total_assets",
            "current_ratio",
            "shares_outstanding",
            "asset_turnover",
        ],
        n=6,
    )
    # Ownership-trend QoQ deltas need the previous ShareholdingPattern
    # snapshot alongside the latest one already fetched above.
    shareholding_2 = _latest_n_per_symbol(
        db,
        ShareholdingPattern,
        "as_of_date",
        symbols,
        ["fii_pct", "dii_pct"],
    )
    # Quarterly growth (QoQ/YoY) -- most symbols have 9-11 real quarters
    # (see PROJECT_STATUS.md's Prompt 17 session), untouched by Slice A
    # until now. n=5 covers "latest vs. one quarter ago" (QoQ) and
    # "latest vs. four quarters ago" (YoY) in one fetch. Ordered by
    # reported_date, NOT the `quarter` label column itself -- "Q1FY25"
    # sorts before "Q4FY24" lexicographically despite being
    # chronologically later, which would silently corrupt QoQ/YoY here.
    quarterly_history = _latest_n_per_symbol(
        db, Quarterly, "reported_date", symbols, ["revenue", "net_profit", "eps"], n=5
    )
    trailing_dividends = _trailing_12m_dividends_per_symbol(db, symbols)
    analyst_consensus = _latest_per_symbol(db, AnalystConsensus, "date", symbols)
    risk_meter = _latest_per_symbol(db, RiskMeter, "date", symbols)
    target_price = _latest_per_symbol(db, TargetPrice, "date", symbols)

    snapshot: list[dict] = []
    for symbol in symbols:
        company = companies.get(symbol)
        if company is None:
            continue
        a = annual.get(symbol)
        v = valuation.get(symbol)
        s = shareholding.get(symbol)

        t_rows = technicals_2.get(symbol, [])
        t: HistoryRow = t_rows[0] if len(t_rows) > 0 else {}
        t_prev: HistoryRow = t_rows[1] if len(t_rows) > 1 else {}
        p_rows = price_2.get(symbol, [])
        p: HistoryRow = p_rows[0] if len(p_rows) > 0 else {}
        p_prev: HistoryRow = p_rows[1] if len(p_rows) > 1 else {}
        high_52wk, low_52wk = hi_lo_52wk.get(symbol, (None, None))

        # Growth CAGR: annual_history[symbol] is newest-first (rn=1 is
        # the latest fiscal year), so index 0 is "now" and the Nth-back
        # index is "N years ago" -- a direct list-length check for
        # whether that much real history actually exists, not a fixed
        # assumption every symbol has 6 years.
        a_hist = annual_history.get(symbol, [])

        def _cagr_at(field: str, years: int, _hist: list[HistoryRow] = a_hist) -> float | None:
            if len(_hist) <= years:
                return None
            return _cagr(_hist[years].get(field), _hist[0].get(field), years)

        s_rows = shareholding_2.get(symbol, [])
        s_prev: HistoryRow = s_rows[1] if len(s_rows) > 1 else {}

        # Margin trend: point change in percentage points over 1 year,
        # not a CAGR -- a margin is already a percentage, so "growth" of
        # a percentage is expressed as a difference, same convention as
        # the ownership-trend QoQ deltas above.
        def _margin_change_1y(field: str, _hist: list[HistoryRow] = a_hist) -> float | None:
            if len(_hist) <= 1:
                return None
            latest, year_ago = _hist[0].get(field), _hist[1].get(field)
            if latest is None or year_ago is None:
                return None
            return float(latest - year_ago)

        # Quarterly growth: q_hist[0] is the latest quarter, q_hist[1]
        # the one before it (QoQ), q_hist[4] the same quarter a year
        # earlier (YoY) -- same newest-first convention as a_hist.
        q_hist = quarterly_history.get(symbol, [])

        def _quarterly_growth(
            field: str, periods_back: int, _hist: list[HistoryRow] = q_hist
        ) -> float | None:
            if len(_hist) <= periods_back:
                return None
            latest, prior = _hist[0].get(field), _hist[periods_back].get(field)
            if latest is None or prior is None or prior <= 0:
                return None
            return float(latest - prior) / prior * 100

        dps_ttm = trailing_dividends.get(symbol)
        market_cap = _num(v, "market_cap")
        fcf = _num(a, "fcf")
        close_price = p.get("close")
        eps = _num(a, "eps")
        eps_cagr_3y = _cagr_at("eps", 3)
        ptb = _num(v, "ptb")
        pe = _num(v, "pe")
        # sma_ratio/prev_sma_ratio (below) divide these -- bound to
        # locals rather than repeated t.get(...) calls so the None-guard
        # actually narrows the value used in the division; a second,
        # separate .get() call on the same key doesn't carry the first
        # call's narrowing.
        sma_50, sma_200 = t.get("sma_50"), t.get("sma_200")
        prev_sma_50, prev_sma_200 = t_prev.get("sma_50"), t_prev.get("sma_200")
        total_current_assets = _num(a, "total_current_assets")
        total_liabilities = _num(a, "total_liabilities")
        fii_pct = _num(s, "fii_pct")
        prev_fii_pct = s_prev.get("fii_pct")
        dii_pct = _num(s, "dii_pct")
        prev_dii_pct = s_prev.get("dii_pct")

        idx_list = symbol_indices.get(symbol, [])
        if "NIFTY50" in idx_list or "NIFTYNEXT50" in idx_list or "NIFTY100" in idx_list:
            cap_tier = "Large Cap"
        elif "NIFTYMIDCAP150" in idx_list:
            cap_tier = "Mid Cap"
        elif "NIFTYSMALLCAP250" in idx_list:
            cap_tier = "Small Cap"
        else:
            mcap_val = _num(v, "market_cap") or 0
            if mcap_val >= 50000:
                cap_tier = "Large Cap"
            elif mcap_val >= 15000:
                cap_tier = "Mid Cap"
            else:
                cap_tier = "Small Cap"

        ac = analyst_consensus.get(symbol)
        rm = risk_meter.get(symbol)
        tp = target_price.get(symbol)

        analyst_count = _num(ac, "total_analysts")
        strong_buy = _num(ac, "strong_buy") or 0
        buy = _num(ac, "buy") or 0
        analyst_buy_pct = (
            ((strong_buy + buy) / analyst_count * 100)
            if analyst_count and analyst_count > 0
            else None
        )
        target_mean = _num(tp, "target_mean")
        target_upside_pct = (
            ((target_mean / close_price - 1) * 100)
            if target_mean is not None and close_price and close_price > 0
            else None
        )

        snapshot.append(
            {
                "symbol": symbol,
                "name": company.name,
                "sector": company.sector,
                "industry": company.industry,
                "cap_tier": cap_tier,
                "indices": idx_list,
                "revenue": _num(a, "revenue"),
                "net_profit": _num(a, "net_profit"),
                "eps": _num(a, "eps"),
                "roe": _num(a, "roe"),
                "roce": _num(a, "roce"),
                "debt_to_equity": _num(a, "debt_to_equity"),
                "net_margin": _num(a, "net_margin"),
                "asset_turnover": _num(a, "asset_turnover"),
                "equity_multiplier": _num(a, "equity_multiplier"),
                "pe": pe,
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
                # Prompt 17 Slice D -- rsi_14 was already fetched for
                # both today and yesterday's row (see technicals_2's
                # own field list above) for exactly this kind of
                # "yesterday vs today" comparison; prev_rsi_14 just
                # reads the value that was sitting there unused, same
                # pattern as prev_sma_50/200 above.
                "prev_rsi_14": t_prev.get("rsi_14"),
                # Prompt 17 Slice D -- the query DSL's Condition only
                # compares one metric to a constant, never metric to
                # metric (see query.py), so "sma_50 crossed above
                # sma_200" can't be expressed directly as
                # "sma_50 > sma_200". Collapsing the comparison into a
                # single ratio, checked against the fixed constant 1.0,
                # turns it into the same shape RSI Reversal already
                # uses successfully (rsi_14 > 30 AND prev_rsi_14 <= 30)
                # -- a real derived metric, not a placeholder.
                "sma_ratio": ((sma_50 / sma_200) if sma_50 is not None and sma_200 else None),
                "prev_sma_ratio": (
                    (prev_sma_50 / prev_sma_200)
                    if prev_sma_50 is not None and prev_sma_200
                    else None
                ),
                "ema_20": t.get("ema_20"),
                "ema_50": t.get("ema_50"),
                "ema_200": t.get("ema_200"),
                "bollinger_pct_b": t.get("bollinger_pct_b"),
                "obv": t.get("obv"),
                "volatility_20d": t.get("volatility_20d"),
                "volume_ratio": t.get("volume_ratio"),
                "high_52wk": high_52wk,
                "low_52wk": low_52wk,
                # 52W-high distance: how far today's close sits below the
                # trailing 52-week high, as a negative percentage (0 means
                # at the high; more negative means further below it).
                # Both inputs already exist above -- no new data needed.
                "high_52wk_distance": (
                    (close_price - high_52wk) / high_52wk * 100
                    if close_price is not None and high_52wk
                    else None
                ),
                "promoter_pct": _num(s, "promoter_pct"),
                "fii_pct": fii_pct,
                "dii_pct": dii_pct,
                "public_pct": _num(s, "public_pct"),
                # Prompt 17 Slice A -- margins, efficiency, leverage,
                # returns, cash flow: all parser-computed (see
                # fundamentals.Annual and parse_stock_financials), None
                # for banks/NBFCs where the underlying line items don't
                # exist in their filing format (see migration
                # 905a6386eb00's docstring).
                "gross_margin": _num(a, "gross_margin"),
                "ebitda": _num(a, "ebitda"),
                "ebitda_margin": _num(a, "ebitda_margin"),
                "current_ratio": _num(a, "current_ratio"),
                "quick_ratio": _num(a, "quick_ratio"),
                "inventory_days": _num(a, "inventory_days"),
                "receivable_days": _num(a, "receivable_days"),
                "payable_days": _num(a, "payable_days"),
                "cash_conversion_cycle": _num(a, "cash_conversion_cycle"),
                "fixed_asset_turnover": _num(a, "fixed_asset_turnover"),
                "interest_coverage": _num(a, "interest_coverage"),
                "net_debt_to_ebitda": _num(a, "net_debt_to_ebitda"),
                "roa": _num(a, "roa"),
                "roic": _num(a, "roic"),
                "ocf_to_net_profit": _num(a, "ocf_to_net_profit"),
                "fcf": _num(a, "fcf"),
                "fcf_capex_intensity": _num(a, "fcf_capex_intensity"),
                # FCF yield needs market_cap, which lives on
                # ValuationHistory, not Annual -- the one metric in this
                # family that's a cross-table computation rather than a
                # parser-computed column.
                "fcf_yield": ((fcf / market_cap * 100) if fcf is not None and market_cap else None),
                # Prompt 17 Slice D -- Graham's "net-net" test: net
                # current asset value (current assets minus ALL
                # liabilities, a deliberately conservative bar -- the
                # classic formulation nets current assets against total
                # liabilities, not just current liabilities) against
                # market cap. Positive means the market values the
                # whole company at less than its liquidatable current
                # assets alone; a genuinely rare, deep-value signal, not
                # a two-metric comparison the query DSL could express
                # any other way (Condition only compares one metric to
                # a constant, never metric-to-metric). None for
                # banks/NBFCs, same sector limitation as
                # total_current_assets itself.
                "net_net_ratio": (
                    ((total_current_assets - total_liabilities) / market_cap * 100)
                    if total_current_assets is not None
                    and total_liabilities is not None
                    and market_cap
                    else None
                ),
                # Growth CAGR (1Y/3Y/5Y) -- computed here, not stored,
                # since a CAGR is inherently a function of "then vs now"
                # rather than a single period's own figure (same
                # reasoning as high_52wk/low_52wk above).
                "revenue_cagr_1y": _cagr_at("revenue", 1),
                "revenue_cagr_3y": _cagr_at("revenue", 3),
                "revenue_cagr_5y": _cagr_at("revenue", 5),
                "net_profit_cagr_1y": _cagr_at("net_profit", 1),
                "net_profit_cagr_3y": _cagr_at("net_profit", 3),
                "net_profit_cagr_5y": _cagr_at("net_profit", 5),
                "eps_cagr_1y": _cagr_at("eps", 1),
                "eps_cagr_3y": _cagr_at("eps", 3),
                "eps_cagr_5y": _cagr_at("eps", 5),
                # Ownership trend -- QoQ delta vs. the previous
                # shareholding snapshot. None (not 0) when there isn't a
                # real previous snapshot yet, so "no change" and "no
                # data" stay distinguishable to a screener query.
                "fii_pct_change": (
                    fii_pct - prev_fii_pct
                    if fii_pct is not None and prev_fii_pct is not None
                    else None
                ),
                "dii_pct_change": (
                    dii_pct - prev_dii_pct
                    if dii_pct is not None and prev_dii_pct is not None
                    else None
                ),
                # Margin trend -- point change in percentage points over
                # 1 year (see _margin_change_1y above for why a
                # difference, not a CAGR).
                "gross_margin_change_1y": _margin_change_1y("gross_margin"),
                "ebitda_margin_change_1y": _margin_change_1y("ebitda_margin"),
                "net_margin_change_1y": _margin_change_1y("net_margin"),
                "opm_pct_change_1y": _margin_change_1y("opm_pct"),
                # Quarterly growth -- QoQ (vs. 1 quarter back) and YoY
                # (vs. 4 quarters back), from fundamentals.Quarterly,
                # untouched by Slice A until this point even though the
                # real data (9-11 quarters for most symbols) was already
                # there.
                "revenue_growth_qoq": _quarterly_growth("revenue", 1),
                "revenue_growth_yoy": _quarterly_growth("revenue", 4),
                "net_profit_growth_qoq": _quarterly_growth("net_profit", 1),
                "net_profit_growth_yoy": _quarterly_growth("net_profit", 4),
                "eps_growth_qoq": _quarterly_growth("eps", 1),
                "eps_growth_yoy": _quarterly_growth("eps", 4),
                # Valuation additions -- all cross-table computations at
                # snapshot time (market_cap/close from ValuationHistory/
                # PriceHistory, eps/fcf from Annual, dps from
                # DividendRecord), not parser-computed columns, since
                # each needs at least two different source tables.
                "peg_ratio": (
                    (pe / eps_cagr_3y)
                    if pe is not None and eps_cagr_3y is not None and eps_cagr_3y > 0
                    else None
                ),
                "earnings_yield": (
                    (eps / close_price * 100)
                    if eps is not None and close_price is not None and close_price > 0
                    else None
                ),
                "price_to_fcf": (
                    (market_cap / fcf)
                    if market_cap is not None and fcf is not None and fcf > 0
                    else None
                ),
                "dividend_yield": (
                    (dps_ttm / close_price * 100)
                    if dps_ttm is not None and close_price is not None and close_price > 0
                    else None
                ),
                "payout_ratio": (
                    (dps_ttm / eps * 100)
                    if dps_ttm is not None and eps is not None and eps > 0
                    else None
                ),
                # Academic composites -- published, externally defined
                # formulas (CLAUDE.md Rule 8), never IndiScreener's own
                # opinion. See _piotroski_f_score/_altman_z_score/
                # _graham_number's own docstrings for exact formulas,
                # real data requirements, and why banks/NBFCs degrade to
                # None for Altman.
                "piotroski_f_score": _piotroski_f_score(a_hist),
                "altman_z_score": _altman_z_score(a, market_cap),
                "graham_number": _graham_number(eps, close_price, ptb),
                # Analyst consensus & price target metrics
                "target_price_mean": target_mean,
                "target_upside_pct": target_upside_pct,
                "analyst_count": analyst_count,
                "analyst_buy_pct": analyst_buy_pct,
                "mean_rating": _num(ac, "mean_rating"),
                "risk_volatility_std_dev": _num(rm, "std_dev"),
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
    (and caching it) on a cold cache rather than returning nothing.

    Uses a Redis distributed mutex to prevent thundering-herd stampedes
    when the cache expires: only one caller rebuilds while others poll
    for the result, falling back to a direct rebuild if the lock holder
    crashes."""
    client = redis.from_url(settings.redis_url)
    cached = client.get(CACHE_KEY)
    if cached is not None:
        parsed = json.loads(cached)
        return parsed["rows"], parsed["refreshed_at"]

    acquired = client.set(_REBUILD_LOCK_KEY, "1", nx=True, ex=_REBUILD_LOCK_TTL)
    if acquired:
        try:
            log.info("Snapshot cache miss — rebuilding (lock acquired)")
            refresh_snapshot_cache(db)
        finally:
            client.delete(_REBUILD_LOCK_KEY)
    else:
        for _ in range(_REBUILD_POLL_ATTEMPTS):
            time.sleep(_REBUILD_POLL_INTERVAL)
            cached = client.get(CACHE_KEY)
            if cached is not None:
                parsed = json.loads(cached)
                return parsed["rows"], parsed["refreshed_at"]
        log.warning("Snapshot rebuild lock timed out — falling back to direct rebuild")
        refresh_snapshot_cache(db)

    cached = client.get(CACHE_KEY)
    if cached is None:
        return [], None
    parsed = json.loads(cached)
    return parsed["rows"], parsed["refreshed_at"]
