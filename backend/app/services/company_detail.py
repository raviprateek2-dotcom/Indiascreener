"""
Company detail page assembly -- BUILD_PLAN.md Prompt 5.

Deliberately independent of app/services/screener/snapshot.py: that
module builds a Redis-cached, whole-Nifty-100 flat row set purpose-built
for the screener's filter/sort use case. This page needs one company's
full history across several tables, not a single latest-row-per-table
flattening, so it queries directly and scopes every query to the
requested symbol -- no dependency on screener cache freshness or
schema, and no cost from deserializing all ~100 companies to read one.

Real, deliberate scope boundaries (not silent omissions):

- **Dividend yield**: computed from `market_data.DividendRecord` (real
  rupee-per-share amounts from /stock's embedded
  `stockCorporateActionData.dividend[]`, verified via
  scripts/verify_dividend_data.py against BAJFINANCE and ITC) as a
  trailing-12-month sum divided by CMP -- deliberately NOT from
  `/corporate_actions`'s `dividends` table (still ingested into
  `CorporateAction` for the general timeline), whose percent-of-face-value
  column real data showed can be split across multiple same-date rows
  needing to be summed, and would also need face value (never ingested).
  See `market_data.DividendRecord`'s and
  `parsers.py::parse_stock_dividends`'s docstrings for the full
  reasoning. `dividend_yield_available` is `False` (not a fabricated
  0%) only when zero `DividendRecord` rows exist for the symbol at all --
  a real zero (dividend history exists, none in the trailing window) is
  returned as `0.0`, distinct from "no data ingested yet".
- **Standalone financials**: `fundamentals.annual`/`quarterly` only ever
  ingest `basis="consolidated"` (see app/worker.py::_write_fundamentals)
  -- whether IndianAPI's `/stock` response even distinguishes standalone
  from consolidated financials was never verified in Prompt 3. Returned
  as `basis_available=["consolidated"]`, not a fake toggle with no real
  second option behind it.
- **Benchmark overlay**: omitted entirely (no field, not even null) --
  Prompt 3 confirmed no genuine Nifty 100 index-level data source exists
  anywhere in IndianAPI (see market_data.IndexHistory's docstring).
  Per BUILD_PLAN.md Prompt 5: "don't fake it with a proxy -- omit the
  feature and note why."
"""

from __future__ import annotations

import datetime as dt

from sqlalchemy.orm import Session

from app.models.content import NewsArticle
from app.models.core import Company, IndexMembership
from app.models.fundamentals import Annual, Quarterly, ShareholdingPattern
from app.models.market_data import (
    CorporateAction,
    DividendRecord,
    PriceHistory,
    ValuationHistory,
)

INDEX_NAME = "NIFTY100"
NEWS_LIMIT = 20
PEER_LIMIT = 5
# Any meaningful promoter pledge is worth surfacing in an informational
# tool -- a design choice, not a verified industry-standard cutoff.
# Adjust if a different convention is preferred.
PLEDGE_FLAG_THRESHOLD_PCT = 10.0


def _company_or_none(db: Session, symbol: str) -> Company | None:
    return db.get(Company, symbol)


def _price_snapshot(db: Session, symbol: str) -> dict:
    rows = (
        db.query(PriceHistory)
        .filter(PriceHistory.symbol == symbol)
        .order_by(PriceHistory.date.desc())
        .limit(2)
        .all()
    )
    if not rows:
        return {"cmp": None, "day_change_abs": None, "day_change_pct": None, "as_of": None}

    latest = rows[0]
    prev = rows[1] if len(rows) > 1 else None
    cmp_ = float(latest.close) if latest.close is not None else None
    prev_close = float(prev.close) if prev and prev.close is not None else None

    day_change_abs = (cmp_ - prev_close) if cmp_ is not None and prev_close is not None else None
    day_change_pct = (
        (day_change_abs / prev_close * 100)
        if day_change_abs is not None and prev_close is not None and prev_close != 0
        else None
    )
    return {
        "cmp": cmp_,
        "day_change_abs": day_change_abs,
        "day_change_pct": day_change_pct,
        "as_of": latest.date.isoformat(),
    }


def _latest_valuation(db: Session, symbol: str) -> ValuationHistory | None:
    return (
        db.query(ValuationHistory)
        .filter(ValuationHistory.symbol == symbol)
        .order_by(ValuationHistory.date.desc())
        .first()
    )


TRAILING_DIVIDEND_WINDOW_DAYS = 365


def _trailing_dividend_per_share(db: Session, symbol: str) -> float | None:
    """Sum of DividendRecord.amount_per_share (real rupee amounts, see
    that model's docstring) over the trailing 12 months from today,
    keyed by ex_date. Returns None (not 0.0) when there are zero
    DividendRecord rows at all for this symbol, so the caller can
    distinguish "verified zero dividends" from "no dividend data
    ingested yet" -- both would otherwise look like a 0% yield."""
    cutoff = dt.date.today() - dt.timedelta(days=TRAILING_DIVIDEND_WINDOW_DAYS)
    rows = db.query(DividendRecord).filter(DividendRecord.symbol == symbol).all()
    if not rows:
        return None
    total = sum(float(r.amount_per_share) for r in rows if r.ex_date >= cutoff)
    return total


def _latest_annual(db: Session, symbol: str) -> Annual | None:
    return (
        db.query(Annual)
        .filter(Annual.symbol == symbol)
        .order_by(Annual.reported_date.desc().nullslast(), Annual.fiscal_year.desc())
        .first()
    )


def build_snapshot_section(db: Session, symbol: str) -> dict:
    price = _price_snapshot(db, symbol)
    valuation = _latest_valuation(db, symbol)
    annual = _latest_annual(db, symbol)

    pe = float(valuation.pe) if valuation and valuation.pe is not None else None
    ptb = float(valuation.ptb) if valuation and valuation.ptb is not None else None
    market_cap = (
        float(valuation.market_cap) if valuation and valuation.market_cap is not None else None
    )
    book_value_per_share = (
        (price["cmp"] / ptb) if price["cmp"] is not None and ptb not in (None, 0) else None
    )

    # Trailing-12-month dividend yield -- see DividendRecord's docstring
    # for why this is sourced from /stock's embedded field (real rupee
    # amounts) rather than /corporate_actions' percent-of-face-value
    # rows. None (not 0.0) when no dividend data has been ingested at
    # all for this symbol, distinct from a verified real zero.
    cmp_ = price["cmp"]
    trailing_dividend = _trailing_dividend_per_share(db, symbol)
    dividend_yield = (
        (trailing_dividend / cmp_ * 100)
        if trailing_dividend is not None and cmp_ is not None and cmp_ != 0
        else None
    )
    dividend_yield_available = dividend_yield is not None

    return {
        "cmp": cmp_,
        "day_change_abs": price["day_change_abs"],
        "day_change_pct": price["day_change_pct"],
        "as_of": price["as_of"],
        "market_cap": market_cap,
        "pe": pe,
        "ptb": ptb,
        "book_value_per_share": book_value_per_share,
        "roe": float(annual.roe) if annual and annual.roe is not None else None,
        "roce": float(annual.roce) if annual and annual.roce is not None else None,
        "dividend_yield": dividend_yield,
        "dividend_yield_available": dividend_yield_available,
    }


def _annual_row(a: Annual) -> dict:
    return {
        "fiscal_year": a.fiscal_year,
        "reported_date": a.reported_date.isoformat() if a.reported_date else None,
        "revenue": float(a.revenue) if a.revenue is not None else None,
        "net_profit": float(a.net_profit) if a.net_profit is not None else None,
        "eps": float(a.eps) if a.eps is not None else None,
        "roe": float(a.roe) if a.roe is not None else None,
        "roce": float(a.roce) if a.roce is not None else None,
        "debt_to_equity": float(a.debt_to_equity) if a.debt_to_equity is not None else None,
        "net_margin": float(a.net_margin) if a.net_margin is not None else None,
        "asset_turnover": float(a.asset_turnover) if a.asset_turnover is not None else None,
        "equity_multiplier": (
            float(a.equity_multiplier) if a.equity_multiplier is not None else None
        ),
        "operating_profit": float(a.operating_profit) if a.operating_profit is not None else None,
        "opm_pct": float(a.opm_pct) if a.opm_pct is not None else None,
    }


def _quarterly_row(q: Quarterly) -> dict:
    return {
        "quarter": q.quarter,
        "reported_date": q.reported_date.isoformat() if q.reported_date else None,
        "revenue": float(q.revenue) if q.revenue is not None else None,
        "net_profit": float(q.net_profit) if q.net_profit is not None else None,
        "eps": float(q.eps) if q.eps is not None else None,
        "operating_profit": float(q.operating_profit) if q.operating_profit is not None else None,
        "opm_pct": float(q.opm_pct) if q.opm_pct is not None else None,
    }


def build_financials_section(db: Session, symbol: str) -> dict:
    annual_rows = (
        db.query(Annual)
        .filter(Annual.symbol == symbol)
        .order_by(Annual.reported_date.asc().nullslast(), Annual.fiscal_year.asc())
        .all()
    )
    quarterly_rows = (
        db.query(Quarterly)
        .filter(Quarterly.symbol == symbol)
        .order_by(Quarterly.reported_date.asc().nullslast(), Quarterly.quarter.asc())
        .all()
    )
    return {
        "annual": [_annual_row(a) for a in annual_rows],
        "annual_periods_available": len(annual_rows),
        "quarterly": [_quarterly_row(q) for q in quarterly_rows],
        "quarterly_periods_available": len(quarterly_rows),
        # Only consolidated is ever ingested (see module docstring) --
        # not a real toggle until standalone is verified as available.
        "basis_available": ["consolidated"],
    }


def build_dupont_section(db: Session, symbol: str) -> dict | None:
    """DuPont ROE = Net Margin x Asset Turnover x Equity Multiplier -- all
    three already computed and stored per period (see
    parsers.py::parse_stock_financials), so this is a display breakdown
    of existing data, not a new calculation. Returns None if the latest
    annual period is missing any of the three factors."""
    annual = _latest_annual(db, symbol)
    if annual is None:
        return None
    net_margin = annual.net_margin
    asset_turnover = annual.asset_turnover
    equity_multiplier = annual.equity_multiplier
    # Individual `is None` checks (not `None in (a, b, c)`) so mypy can
    # actually narrow each variable's type below -- the tuple-membership
    # form is equivalent at runtime but opaque to the type checker.
    if net_margin is None or asset_turnover is None or equity_multiplier is None:
        return None

    net_margin_f = float(net_margin)
    asset_turnover_f = float(asset_turnover)
    equity_multiplier_f = float(equity_multiplier)
    # net_margin is already stored as a percentage (parsers.py:
    # net_profit/revenue*100), and asset_turnover/equity_multiplier are
    # dimensionless ratios -- multiplying them directly already lands in
    # percentage terms matching `roe` below. No extra /100 or *100
    # needed; caught by test_dupont_section_computed_roe_matches_reported
    # asserting against a real hand-picked example (10.0 x 1.5 x 2.0
    # should equal a reported ROE of 30.0, not 0.3).
    computed_roe = net_margin_f * asset_turnover_f * equity_multiplier_f
    return {
        "fiscal_year": annual.fiscal_year,
        "net_margin_pct": net_margin_f,
        "asset_turnover": asset_turnover_f,
        "equity_multiplier": equity_multiplier_f,
        # The stored `roe` came from a direct net_profit/equity calc
        # (parsers.py), not from multiplying these three factors --
        # recomputing it here as a sanity cross-check, not assumed equal.
        "reported_roe": float(annual.roe) if annual.roe is not None else None,
        "computed_roe": computed_roe,
    }


def build_shareholding_section(db: Session, symbol: str) -> dict:
    rows = (
        db.query(ShareholdingPattern)
        .filter(ShareholdingPattern.symbol == symbol)
        .order_by(ShareholdingPattern.as_of_date.asc())
        .all()
    )
    latest = rows[-1] if rows else None
    latest_pledge = (
        float(latest.promoter_pledge_pct)
        if latest and latest.promoter_pledge_pct is not None
        else None
    )
    return {
        "trend": [
            {
                "as_of_date": r.as_of_date.isoformat(),
                "promoter_pct": float(r.promoter_pct) if r.promoter_pct is not None else None,
                "promoter_pledge_pct": (
                    float(r.promoter_pledge_pct) if r.promoter_pledge_pct is not None else None
                ),
                "fii_pct": float(r.fii_pct) if r.fii_pct is not None else None,
                "dii_pct": float(r.dii_pct) if r.dii_pct is not None else None,
                "public_pct": float(r.public_pct) if r.public_pct is not None else None,
            }
            for r in rows
        ],
        "promoter_pledge_flagged": (
            latest_pledge is not None and latest_pledge > PLEDGE_FLAG_THRESHOLD_PCT
        ),
        "promoter_pledge_flag_threshold_pct": PLEDGE_FLAG_THRESHOLD_PCT,
    }


def build_valuation_history_section(db: Session, symbol: str) -> list[dict]:
    rows = (
        db.query(ValuationHistory)
        .filter(ValuationHistory.symbol == symbol)
        .order_by(ValuationHistory.date.asc())
        .all()
    )
    return [
        {
            "date": r.date.isoformat(),
            "pe": float(r.pe) if r.pe is not None else None,
            # No verified IndianAPI source for EV/EBITDA (see
            # market_data.py's ValuationHistory model) -- always null,
            # not estimated.
            "ev_ebitda": float(r.ev_ebitda) if r.ev_ebitda is not None else None,
            "ptb": float(r.ptb) if r.ptb is not None else None,
        }
        for r in rows
    ]


def build_corporate_actions_section(db: Session, symbol: str) -> list[dict]:
    rows = (
        db.query(CorporateAction)
        .filter(CorporateAction.symbol == symbol)
        .order_by(CorporateAction.action_date.asc())
        .all()
    )
    return [
        {
            "action_date": r.action_date.isoformat(),
            "type": r.type,
            "ratio_or_amount": r.ratio_or_amount,
        }
        for r in rows
    ]


def build_news_section(db: Session, symbol: str, limit: int = NEWS_LIMIT) -> list[dict]:
    rows = (
        db.query(NewsArticle)
        .filter(NewsArticle.symbol == symbol)
        .order_by(NewsArticle.published_at.desc())
        .limit(limit)
        .all()
    )
    return [
        {
            "published_at": r.published_at.isoformat(),
            "title": r.title,
            "summary": r.summary,
            "source_url": r.source_url,
            "source_name": r.source_name,
        }
        for r in rows
    ]


def build_peers_section(
    db: Session, symbol: str, company: Company, limit: int = PEER_LIMIT
) -> list[dict]:
    """Sector-based peer comparison, scoped to the Nifty 100 universe.
    Uses direct queries (not the screener's Redis snapshot) so this page
    doesn't depend on screener cache freshness."""
    if company.sector is None:
        return []

    peer_symbols = [
        s
        for (s,) in db.query(IndexMembership.symbol)
        .join(Company, Company.symbol == IndexMembership.symbol)
        .filter(
            IndexMembership.index_name == INDEX_NAME,
            IndexMembership.effective_to.is_(None),
            Company.sector == company.sector,
            Company.symbol != symbol,
        )
        .all()
    ]
    if not peer_symbols:
        return []

    # setdefault (not a dict comprehension) so the first row seen per
    # symbol wins -- rows arrive ordered (symbol, date DESC), so the
    # first row per symbol is the latest one; a plain comprehension would
    # let the last-seen (oldest) row silently overwrite it instead.
    valuations: dict[str, ValuationHistory] = {}
    for vh_row in (
        db.query(ValuationHistory)
        .filter(ValuationHistory.symbol.in_(peer_symbols))
        .order_by(ValuationHistory.symbol, ValuationHistory.date.desc())
        .all()
    ):
        valuations.setdefault(vh_row.symbol, vh_row)

    companies = {
        c.symbol: c for c in db.query(Company).filter(Company.symbol.in_(peer_symbols)).all()
    }

    peers = []
    for peer_symbol in peer_symbols:
        c = companies.get(peer_symbol)
        peer_valuation = valuations.get(peer_symbol)
        if c is None:
            continue
        peers.append(
            {
                "symbol": peer_symbol,
                "name": c.name,
                "market_cap": (
                    float(peer_valuation.market_cap)
                    if peer_valuation and peer_valuation.market_cap is not None
                    else None
                ),
                "pe": (
                    float(peer_valuation.pe)
                    if peer_valuation and peer_valuation.pe is not None
                    else None
                ),
                "ptb": (
                    float(peer_valuation.ptb)
                    if peer_valuation and peer_valuation.ptb is not None
                    else None
                ),
            }
        )
    peers.sort(key=lambda p: (p["market_cap"] is None, -(p["market_cap"] or 0)))
    return peers[:limit]


def build_company_detail(db: Session, symbol: str) -> dict | None:
    company = _company_or_none(db, symbol)
    if company is None:
        return None

    return {
        "symbol": company.symbol,
        "name": company.name,
        "sector": company.sector,
        "industry": company.industry,
        "exchange_bse": company.exchange_bse,
        "exchange_nse": company.exchange_nse,
        "listing_date": company.listing_date.isoformat() if company.listing_date else None,
        "snapshot": build_snapshot_section(db, symbol),
        "financials": build_financials_section(db, symbol),
        "dupont": build_dupont_section(db, symbol),
        "shareholding": build_shareholding_section(db, symbol),
        "valuation_history": build_valuation_history_section(db, symbol),
        "corporate_actions": build_corporate_actions_section(db, symbol),
        "news": build_news_section(db, symbol),
        "peers": build_peers_section(db, symbol, company),
    }


def build_custom_compare(db: Session, symbols: list[str]) -> list[dict]:
    """Custom Compare -- any 2-4 companies, any sector (BUILD_PLAN.md
    Prompt 5). Caller (the router) validates the 2-4 count; this function
    just returns whatever real companies match, silently dropping unknown
    symbols rather than erroring, since a stale/mistyped symbol in a
    multi-symbol compare shouldn't break the other valid ones."""
    companies = {c.symbol: c for c in db.query(Company).filter(Company.symbol.in_(symbols)).all()}
    valuations: dict[str, ValuationHistory] = {}
    for vh_row in (
        db.query(ValuationHistory)
        .filter(ValuationHistory.symbol.in_(symbols))
        .order_by(ValuationHistory.symbol, ValuationHistory.date.desc())
        .all()
    ):
        valuations.setdefault(vh_row.symbol, vh_row)
    annuals: dict[str, Annual] = {}
    for annual_row in (
        db.query(Annual)
        .filter(Annual.symbol.in_(symbols))
        .order_by(Annual.symbol, Annual.reported_date.desc().nullslast(), Annual.fiscal_year.desc())
        .all()
    ):
        annuals.setdefault(annual_row.symbol, annual_row)

    results = []
    for symbol in symbols:
        c = companies.get(symbol)
        if c is None:
            continue
        v = valuations.get(symbol)
        a = annuals.get(symbol)
        price = _price_snapshot(db, symbol)
        results.append(
            {
                "symbol": symbol,
                "name": c.name,
                "sector": c.sector,
                "cmp": price["cmp"],
                "market_cap": float(v.market_cap) if v and v.market_cap is not None else None,
                "pe": float(v.pe) if v and v.pe is not None else None,
                "ptb": float(v.ptb) if v and v.ptb is not None else None,
                "roe": float(a.roe) if a and a.roe is not None else None,
                "roce": float(a.roce) if a and a.roce is not None else None,
                "debt_to_equity": (
                    float(a.debt_to_equity) if a and a.debt_to_equity is not None else None
                ),
            }
        )
    return results
