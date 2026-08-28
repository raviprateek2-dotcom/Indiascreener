"""
Company detail page assembly -- BUILD_PLAN.md Prompt 5.

Deliberately independent of app/services/screener/snapshot.py: that
module builds a Redis-cached, whole-Nifty-250 flat row set purpose-built
for the screener's filter/sort use case. This page needs one company's
full history across several tables, not a single latest-row-per-table
flattening, so it queries directly and scopes every query to the
requested symbol -- no dependency on screener cache freshness or
schema, and no cost from deserializing all ~250 companies to read one.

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
  Prompt 3 confirmed no genuine Nifty index-level data source exists
  anywhere in IndianAPI (see market_data.IndexHistory's docstring).
  Per BUILD_PLAN.md Prompt 5: "don't fake it with a proxy -- omit the
  feature and note why."
"""

from __future__ import annotations

import datetime as dt
import json
import logging
import statistics
from concurrent.futures import ThreadPoolExecutor, as_completed

import redis as redis_lib
from fastapi.encoders import jsonable_encoder
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.core.config import settings
from app.models.content import Announcement, NewsArticle
from app.models.core import Company, IndexMembership
from app.models.fundamentals import Annual, Quarterly, ShareholdingPattern
from app.models.market_data import (
    CorporateAction,
    DividendRecord,
    PriceHistory,
    ValuationHistory,
)
from app.models.users import Account
from app.services.annual_utils import dedup_annual_rows
from app.services.cap_tier import classify_cap_tier
from app.services.key_metrics import resolve_key_metrics
from app.services.screener.metrics import METRICS
from app.services.screener.snapshot import get_cached_snapshot

INDEX_NAME = "NIFTY1000"
NEWS_LIMIT = 20
PEER_LIMIT = 5
# Any meaningful promoter pledge is worth surfacing in an informational
# tool -- a design choice, not a verified industry-standard cutoff.
# Adjust if a different convention is preferred.
PLEDGE_FLAG_THRESHOLD_PCT = 10.0

# Prompt 18a/18c -- the same 9 metrics anchor both the peer-percentile
# section and the key-metrics header's default selection (18c lets a
# user override this list per-account; this is only the fallback).
# Chosen for being broadly interpretable across sectors and for
# spanning valuation/returns/leverage/margin/growth rather than
# clustering in one category -- not derived from any external ranking.
DEFAULT_KEY_METRICS: list[str] = [
    "market_cap",
    "pe",
    "ptb",
    "roe",
    "roce",
    "debt_to_equity",
    "net_margin",
    "dividend_yield",
    "revenue_growth_yoy",
]

# Minimum number of OTHER real-industry companies (excluding the company
# itself) with a real, non-null value for a given metric before a
# percentile is shown for it. Below this, "beats N% of peers" would be a
# precise-looking number over a near-empty set -- omitted instead, same
# discipline as ev_ebitda and the sector-limited Slice A metrics. Real
# industry sizes span 1 (Construction, Telecommunication) to 23
# (Financial Services) -- see the Prompt 18 session's real DB query --
# so several industries will legitimately never clear this bar.
MIN_PEER_COUNT_FOR_PERCENTILE = 3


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


def build_dividend_history(db: Session, symbol: str) -> list[dict]:
    rows = (
        db.query(DividendRecord)
        .filter(DividendRecord.symbol == symbol)
        .order_by(DividendRecord.ex_date.desc())
        .all()
    )
    return [
        {
            "ex_date": r.ex_date.isoformat(),
            "amount_per_share": float(r.amount_per_share),
            "dividend_type": r.dividend_type,
        }
        for r in rows
    ]


TRAILING_DIVIDEND_WINDOW_DAYS = 365


def _trailing_dividend_per_share(db: Session, symbol: str) -> float | None:
    """Sum of DividendRecord.amount_per_share (real rupee amounts, see
    that model's docstring) over the trailing 12 months from today,
    keyed by ex_date. Returns None (not 0.0) when there are zero
    DividendRecord rows at all for this symbol, so the caller can
    distinguish "verified zero dividends" from "no dividend data
    ingested yet" -- both would otherwise look like a 0% yield."""
    cutoff = dt.date.today() - dt.timedelta(days=TRAILING_DIVIDEND_WINDOW_DAYS)
    has_records = (
        db.query(DividendRecord.id).filter(DividendRecord.symbol == symbol).limit(1).scalar()
    )
    if not has_records:
        return None
    total = (
        db.query(func.sum(DividendRecord.amount_per_share))
        .filter(DividendRecord.symbol == symbol, DividendRecord.ex_date >= cutoff)
        .scalar()
    )
    return float(total) if total is not None else 0.0


def _latest_annual(db: Session, symbol: str) -> Annual | None:
    rows = (
        db.query(Annual)
        .filter(Annual.symbol == symbol)
        .order_by(Annual.reported_date.asc().nullslast(), Annual.fiscal_year.asc())
        .all()
    )
    if not rows:
        return None
    deduped = dedup_annual_rows(rows)
    return deduped[-1] if deduped else None


def build_snapshot_section(db: Session, symbol: str) -> dict:
    price = _price_snapshot(db, symbol)
    valuation = _latest_valuation(db, symbol)
    annual = _latest_annual(db, symbol)

    pe = float(valuation.pe) if valuation and valuation.pe is not None else None
    ptb = float(valuation.ptb) if valuation and valuation.ptb is not None else None
    market_cap = (
        float(valuation.market_cap) if valuation and valuation.market_cap is not None else None
    )
    index_names = [
        name
        for (name,) in db.query(IndexMembership.index_name)
        .filter(IndexMembership.symbol == symbol, IndexMembership.effective_to.is_(None))
        .all()
    ]
    cap_tier = classify_cap_tier(index_names, market_cap)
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
        "cap_tier": cap_tier,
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
        # Balance sheet and cash flow -- real, already-ingested fields
        # that sat on this model unused until this session (user asked
        # directly whether we were receiving this data; we were, it
        # just was never exposed). Annual-only: confirmed live against
        # /stock that IndianAPI's quarterly/interim periods never
        # carry balance-sheet or cash-flow figures at all.
        "total_assets": float(a.total_assets) if a.total_assets is not None else None,
        "total_liabilities": (
            float(a.total_liabilities) if a.total_liabilities is not None else None
        ),
        "total_equity": float(a.total_equity) if a.total_equity is not None else None,
        "total_debt": float(a.total_debt) if a.total_debt is not None else None,
        "cash": float(a.cash) if a.cash is not None else None,
        "total_current_assets": (
            float(a.total_current_assets) if a.total_current_assets is not None else None
        ),
        "total_current_liabilities": (
            float(a.total_current_liabilities) if a.total_current_liabilities is not None else None
        ),
        "total_inventory": float(a.total_inventory) if a.total_inventory is not None else None,
        "accounts_receivable": (
            float(a.accounts_receivable) if a.accounts_receivable is not None else None
        ),
        "accounts_payable": (float(a.accounts_payable) if a.accounts_payable is not None else None),
        "net_ppe": float(a.net_ppe) if a.net_ppe is not None else None,
        "retained_earnings": (
            float(a.retained_earnings) if a.retained_earnings is not None else None
        ),
        "operating_cash_flow": (
            float(a.operating_cash_flow) if a.operating_cash_flow is not None else None
        ),
        "capital_expenditures": (
            float(a.capital_expenditures) if a.capital_expenditures is not None else None
        ),
        "fcf": float(a.fcf) if a.fcf is not None else None,
        "gross_profit": float(a.gross_profit) if a.gross_profit is not None else None,
        "cost_of_revenue": float(a.cost_of_revenue) if a.cost_of_revenue is not None else None,
        "depreciation_amortization": (
            float(a.depreciation_amortization) if a.depreciation_amortization is not None else None
        ),
        "interest_expense": float(a.interest_expense) if a.interest_expense is not None else None,
        "income_tax_expense": (
            float(a.income_tax_expense) if a.income_tax_expense is not None else None
        ),
        "income_before_tax": (
            float(a.income_before_tax) if a.income_before_tax is not None else None
        ),
        "ebitda": float(a.ebitda) if a.ebitda is not None else None,
        "shares_outstanding": (
            float(a.shares_outstanding) if a.shares_outstanding is not None else None
        ),
        "gross_margin": float(a.gross_margin) if a.gross_margin is not None else None,
        "ebitda_margin": float(a.ebitda_margin) if a.ebitda_margin is not None else None,
        "current_ratio": float(a.current_ratio) if a.current_ratio is not None else None,
        "quick_ratio": float(a.quick_ratio) if a.quick_ratio is not None else None,
        "inventory_days": float(a.inventory_days) if a.inventory_days is not None else None,
        "receivable_days": float(a.receivable_days) if a.receivable_days is not None else None,
        "payable_days": float(a.payable_days) if a.payable_days is not None else None,
        "cash_conversion_cycle": (
            float(a.cash_conversion_cycle) if a.cash_conversion_cycle is not None else None
        ),
        "fixed_asset_turnover": (
            float(a.fixed_asset_turnover) if a.fixed_asset_turnover is not None else None
        ),
        "interest_coverage": (
            float(a.interest_coverage) if a.interest_coverage is not None else None
        ),
        "net_debt_to_ebitda": (
            float(a.net_debt_to_ebitda) if a.net_debt_to_ebitda is not None else None
        ),
        "roa": float(a.roa) if a.roa is not None else None,
        "roic": float(a.roic) if a.roic is not None else None,
        "ocf_to_net_profit": (
            float(a.ocf_to_net_profit) if a.ocf_to_net_profit is not None else None
        ),
        "fcf_capex_intensity": (
            float(a.fcf_capex_intensity) if a.fcf_capex_intensity is not None else None
        ),
        "working_capital_days": (
            float(a.working_capital_days) if a.working_capital_days is not None else None
        ),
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
    deduped_annuals = dedup_annual_rows(annual_rows)
    quarterly_rows = (
        db.query(Quarterly)
        .filter(Quarterly.symbol == symbol)
        .order_by(Quarterly.reported_date.asc().nullslast(), Quarterly.quarter.asc())
        .all()
    )
    return {
        "annual": [_annual_row(a) for a in deduped_annuals],
        "annual_periods_available": len(deduped_annuals),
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


def build_computed_valuation_history(db: Session, symbol: str) -> list[dict]:
    """
    Historical P/E and P/B computed from data already in our own
    database -- real close prices (market_data.price_history) divided
    by the most recently reported annual EPS / book value per share as
    of each date -- not fetched from IndianAPI, which only ever gives
    a single "current" value with no historical series at all.

    **Explicitly a disclosed approximation, not a substitute for
    build_valuation_history_section's real figures.** IndianAPI's own
    "current" P/E/P/B (parse_stock_valuation's
    pPerEExcludingExtraordinaryItemsMostRecentFiscalYear /
    priceToBookMostRecentFiscalYear) is itself fiscal-year-based, not
    trailing-twelve-month, which this replicates for consistency with
    that figure rather than introducing a different methodology -- but
    Annual.reported_date is the fiscal year-*end* date, not the real
    public-disclosure date (Indian companies typically announce annual
    results 4-8 weeks after fiscal year end), so a computed point right
    around a fiscal year transition can lag what the market actually
    knew by that window. Sanity-checked against RELIANCE's real
    current figures before this was written: computed P/E 22.05 vs.
    reported 22.18, computed P/B 1.97 vs. reported 1.98 -- close, not
    identical, which is the expected shape of this approximation.

    A price date is skipped (not fabricated) when there's no annual
    row reported on or before it yet, or when the relevant denominator
    (eps, shares_outstanding) is missing or non-positive for that year
    -- same "don't compute over a hole" discipline as the CAGR section
    and DuPont breakdown.
    """
    annual_rows = (
        db.query(Annual)
        .filter(Annual.symbol == symbol, Annual.reported_date.isnot(None))
        .order_by(Annual.reported_date.asc())
        .all()
    )
    if not annual_rows:
        return []

    price_rows = (
        db.query(PriceHistory)
        .filter(PriceHistory.symbol == symbol, PriceHistory.close.isnot(None))
        .order_by(PriceHistory.date.asc())
        .all()
    )

    result: list[dict] = []
    annual_idx = 0
    current: Annual | None = None
    for price_row in price_rows:
        close_value = price_row.close
        if close_value is None:
            continue

        # annual_rows and price_rows are both date-ascending, so
        # advancing `current` only ever moves forward -- a merge, not
        # a fresh scan per price date.
        while annual_idx < len(annual_rows):
            candidate = annual_rows[annual_idx]
            candidate_date = candidate.reported_date
            if candidate_date is None or candidate_date > price_row.date:
                break
            current = candidate
            annual_idx += 1
        if current is None:
            continue  # before this company's earliest real reported year

        close = float(close_value)
        eps = float(current.eps) if current.eps is not None else None
        computed_pe = close / eps if eps is not None and eps > 0 else None

        equity = float(current.total_equity) if current.total_equity is not None else None
        shares = (
            float(current.shares_outstanding) if current.shares_outstanding is not None else None
        )
        book_value_per_share = (
            equity / shares if equity is not None and shares is not None and shares > 0 else None
        )
        computed_ptb = (
            close / book_value_per_share
            if book_value_per_share is not None and book_value_per_share > 0
            else None
        )

        if computed_pe is None and computed_ptb is None:
            continue
        result.append(
            {
                "date": price_row.date.isoformat(),
                "computed_pe": computed_pe,
                "computed_ptb": computed_ptb,
            }
        )
    return result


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


ANNOUNCEMENTS_LIMIT = 20


def build_announcements_section(
    db: Session,
    symbol: str,
    limit: int = ANNOUNCEMENTS_LIMIT,
) -> list[dict]:
    rows = (
        db.query(Announcement)
        .filter(Announcement.symbol == symbol)
        .order_by(Announcement.date.desc())
        .limit(limit)
        .all()
    )
    return [
        {
            "date": r.date.isoformat(),
            "category": r.category,
            "title": r.title,
            "source_url": r.source_url,
        }
        for r in rows
    ]


def build_peers_section(
    db: Session, symbol: str, company: Company, limit: int = PEER_LIMIT
) -> list[dict]:
    """Sector-based peer comparison, scoped to the Nifty 250 universe.
    Uses direct queries (not the screener's Redis snapshot) so this page
    doesn't depend on screener cache freshness.

    Groups on `Company.industry`, not `Company.sector` -- confirmed for
    real (Prompt 18 session) that `sector` has never had a source at
    all: the real captured /stock response's only classification field
    is `industry` (see the raw response in
    backend/scripts/output/prompt3_raw_responses.json -- there is no
    "sector" key anywhere in it), and grepping parsers.py/worker.py
    confirms `Company.sector` is never written by anything. It was
    scaffolding for a field that turned out not to exist, the same
    "unpopulated column with no verified source" situation as
    market_data.valuation_history.ev_ebitda, just never documented as
    such -- this function's original `if company.sector is None: return
    []` guard meant peer comparison silently returned nothing for
    every company, always, since sector is 0/100 populated in the real
    database. `industry` is 100/100 populated with real, meaningful
    groupings ("Information Technology", "Financial Services", etc.)."""
    if company.industry is None:
        return []

    peer_symbols = [
        s
        for (s,) in db.query(IndexMembership.symbol)
        .join(Company, Company.symbol == IndexMembership.symbol)
        .filter(
            IndexMembership.index_name == INDEX_NAME,
            IndexMembership.effective_to.is_(None),
            Company.industry == company.industry,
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


def build_peer_percentile_section(
    db: Session, symbol: str, company: Company, key_metrics: list[str] = DEFAULT_KEY_METRICS
) -> list[dict]:
    """Prompt 18a -- per-metric percentile rank against real Nifty 250
    industry peers (Company.industry; see build_peers_section's
    docstring for why industry, not sector). Deliberately NOT a single
    blended score: each metric in `key_metrics` gets its own real
    percentile and peer median, so there is nothing here resembling the
    rejected 6-Pillar Scorecard / 0-10 composite (BUILD_PLAN_V2 Conflict
    Register C1) -- a build failure per this prompt's own kill
    criterion.

    `key_metrics` defaults to DEFAULT_KEY_METRICS but is meant to be the
    caller's *resolved* per-user selection (see
    app/services/key_metrics.py) -- Prompt 18c's editable header and
    this percentile section intentionally show the same metric set, so
    customising one customises both rather than drifting apart.

    Reuses the screener's Redis-cached snapshot (get_cached_snapshot)
    rather than direct queries: it already has every metric this needs,
    pre-computed, for all ~250 companies -- the same reuse
    community.py's discover_feed already relies on. Falls back to a
    fresh Postgres build on a cold cache (see snapshot.py), never
    IndianAPI, so this stays a live-request-safe read (Rule 5).

    A metric is included only when this company AND at least
    MIN_PEER_COUNT_FOR_PERCENTILE other real industry peers have a
    non-null value for it -- e.g. margin metrics stay absent for banks,
    and any industry with too few members (Construction: 1,
    Telecommunication: 1, and several 2-member industries) will simply
    never populate percentiles at all. Returns [] (not a fabricated
    single-company percentile) whenever the company's industry is
    unknown or too small."""
    if company.industry is None:
        return []

    rows, _refreshed_at = get_cached_snapshot(db)
    peer_group = [r for r in rows if r.get("industry") == company.industry]
    self_row = next((r for r in peer_group if r.get("symbol") == symbol), None)
    if self_row is None:
        return []

    result = []
    for metric_name in key_metrics:
        metric_def = METRICS[metric_name]
        self_value = self_row.get(metric_name)
        if self_value is None:
            continue
        peer_values = [
            r[metric_name]
            for r in peer_group
            if r.get("symbol") != symbol and r.get(metric_name) is not None
        ]
        if len(peer_values) < MIN_PEER_COUNT_FOR_PERCENTILE:
            continue
        beaten = sum(1 for v in peer_values if v < self_value)
        percentile = beaten / len(peer_values) * 100
        result.append(
            {
                "metric": metric_name,
                "display_name": metric_def.display_name,
                "unit": metric_def.unit,
                "value": self_value,
                "peer_median": statistics.median(peer_values),
                "percentile": percentile,
                "peer_count": len(peer_values),
            }
        )
    return result


# Prompt 18b -- hardcoded defaults. BUILD_PLAN_V2 defers an admin
# threshold editor to Prompt 23 ("Thresholds admin-configurable (Prompt
# 23) and shown to the user"); until that lands, this is the one real
# number driving the ROCE observation, not a placeholder -- and it's
# surfaced in the API response so the frontend can show it inline
# ("shown to the user") without hardcoding a second copy of it.
ROCE_OBSERVATION_THRESHOLD_PCT = 20.0


def _yoy_trend_observation(annual_rows: list[dict], field: str, field_label: str) -> str | None:
    """Prompt 18b -- states, factually, how many of the last 3
    year-on-year comparisons for `field` were a decline, phrased in
    whichever direction actually occurred (all up / all down / mixed).
    Never selectively surfaced only when the trend is unfavourable --
    the same rule runs and reports every time real data supports it, an
    unbroken run of growth reads as plainly as an unbroken decline.
    Needs at least 2 real (non-null) annual values to say anything;
    looks at the most recent 4 (up to 3 YoY comparisons), same window
    convention as snapshot.py's own CAGR/margin-trend fields."""
    values = [(a["fiscal_year"], a[field]) for a in annual_rows if a.get(field) is not None]
    if len(values) < 2:
        return None
    recent = values[-4:]
    total = len(recent) - 1
    declined = sum(1 for i in range(1, len(recent)) if recent[i][1] < recent[i - 1][1])
    if declined == 0:
        return f"{field_label} grew year-on-year in each of the last {total} years."
    if declined == total:
        return f"{field_label} declined year-on-year in each of the last {total} years."
    return f"{field_label} declined year-on-year in {declined} of the last {total} years."


def _roce_threshold_observation(annual_rows: list[dict]) -> str | None:
    """See ROCE_OBSERVATION_THRESHOLD_PCT's docstring -- a hardcoded
    default, not a placeholder, pending Prompt 23's admin editor."""
    recent = [a for a in annual_rows if a.get("roce") is not None][-3:]
    if not recent:
        return None
    years = ", ".join(str(a["fiscal_year"]) for a in recent)
    total = len(recent)
    above = sum(1 for a in recent if a["roce"] > ROCE_OBSERVATION_THRESHOLD_PCT)
    threshold_label = f"{ROCE_OBSERVATION_THRESHOLD_PCT:.0f}%"
    suffix = f"in each of the last {total} financial years ({years})."
    if above == total:
        return f"ROCE above {threshold_label} {suffix}"
    if above == 0:
        return f"ROCE below {threshold_label} {suffix}"
    return f"ROCE above {threshold_label} in {above} of the last {total} financial years ({years})."


def _promoter_holding_observation(shareholding_trend: list[dict]) -> str | None:
    """Latest row only -- shareholding_trend is already ascending by
    as_of_date (see build_shareholding_section)."""
    if not shareholding_trend:
        return None
    latest = shareholding_trend[-1]
    promoter_pct = latest.get("promoter_pct")
    if promoter_pct is None:
        return None
    pledge_pct = latest.get("promoter_pledge_pct")
    if pledge_pct is not None:
        return f"Promoter holding {promoter_pct:.1f}%, of which {pledge_pct:.1f}% pledged."
    return f"Promoter holding {promoter_pct:.1f}% (pledge data not available)."


def _debt_to_equity_vs_peers_observation(
    peer_percentiles: list[dict], industry: str | None
) -> str | None:
    """Reuses 18a's peer-percentile computation rather than re-querying
    peers -- same real industry median, not a second calculation that
    could drift from what the percentile band above already shows."""
    if industry is None:
        return None
    entry = next((p for p in peer_percentiles if p["metric"] == "debt_to_equity"), None)
    if entry is None:
        return None
    value, median = entry["value"], entry["peer_median"]
    if value > median:
        comparison = "above"
    elif value < median:
        comparison = "below"
    else:
        comparison = "in line with"
    return f"Debt-to-equity {value:.2f} — {comparison} the {industry} median of {median:.2f}."


def build_observations_section(
    annual_rows: list[dict],
    shareholding_trend: list[dict],
    peer_percentiles: list[dict],
    industry: str | None,
) -> list[str]:
    """Prompt 18b -- neutral factual statements with the triggering
    threshold stated inline, replacing the rejected "Pros & Cons" framing
    (BUILD_PLAN_V2 Conflict Register C1). Deliberately NOT split into
    green/red buckets: the return value is one flat, identically-styled
    list, and every rule that has enough real data to evaluate always
    contributes a sentence -- there is no code path here that runs a
    rule only when the answer would be flattering, which is what would
    turn "mechanical observation" into cherry-picked spin.

    Each rule pulls only from data already computed elsewhere on this
    same page (annual financials, shareholding trend, 18a's peer
    percentiles) -- no new queries, no new numbers a reader can't also
    see broken out in the sections above."""
    candidates = [
        _roce_threshold_observation(annual_rows),
        _yoy_trend_observation(annual_rows, "revenue", "Revenue"),
        _yoy_trend_observation(annual_rows, "net_margin", "Net margin"),
        _promoter_holding_observation(shareholding_trend),
        _debt_to_equity_vs_peers_observation(peer_percentiles, industry),
    ]
    return [c for c in candidates if c is not None]


def build_key_metrics_section(db: Session, symbol: str, key_metrics: list[str]) -> list[dict]:
    """Prompt 18c -- this company's own value for each metric in
    `key_metrics`, in the given order (the user's chosen order, or
    DEFAULT_KEY_METRICS's order for everyone else). Reuses the same
    cached snapshot row 18a's peer percentiles already read -- one real
    number per metric, not a second, potentially-divergent calculation.
    A metric with no real value for this company (e.g. margin fields
    for a bank) still gets an entry with `value: None` -- the header
    renders it as an em-dash rather than silently dropping the tile the
    user chose to see."""
    rows, _refreshed_at = get_cached_snapshot(db)
    self_row = next((r for r in rows if r.get("symbol") == symbol), None)
    return [
        {
            "metric": metric_name,
            "display_name": METRICS[metric_name].display_name,
            "unit": METRICS[metric_name].unit,
            "value": self_row.get(metric_name) if self_row else None,
        }
        for metric_name in key_metrics
    ]


_SNAPSHOT_EXTRA_FIELDS = [
    "piotroski_f_score",
    "altman_z_score",
    "graham_number",
    "peg_ratio",
    "earnings_yield",
    "price_to_fcf",
    "fcf_yield",
    "payout_ratio",
    "net_net_ratio",
    "high_52wk",
    "low_52wk",
    "high_52wk_distance",
    "revenue_cagr_1y",
    "revenue_cagr_3y",
    "revenue_cagr_5y",
    "net_profit_cagr_1y",
    "net_profit_cagr_3y",
    "net_profit_cagr_5y",
    "eps_cagr_1y",
    "eps_cagr_3y",
    "eps_cagr_5y",
    "revenue_growth_qoq",
    "revenue_growth_yoy",
    "net_profit_growth_qoq",
    "net_profit_growth_yoy",
    "eps_growth_qoq",
    "eps_growth_yoy",
    "gross_margin_change_1y",
    "ebitda_margin_change_1y",
    "net_margin_change_1y",
    "opm_pct_change_1y",
    "fii_pct_change",
    "dii_pct_change",
]


def build_snapshot_extras(db: Session, symbol: str) -> dict:
    """Fields from the screener's cached snapshot that add value on the
    company detail page -- composite scores, CAGRs, valuation ratios,
    52-week data, margin trends, and ownership changes. Reuses the same
    Redis-cached snapshot (no extra queries, no IndianAPI calls)."""
    rows, _refreshed_at = get_cached_snapshot(db)
    self_row = next((r for r in rows if r.get("symbol") == symbol), None)
    if self_row is None:
        return {field: None for field in _SNAPSHOT_EXTRA_FIELDS}
    return {field: self_row.get(field) for field in _SNAPSHOT_EXTRA_FIELDS}


def _run_with_fresh_session(fn, *args):
    """Run a section builder in its own short-lived DB session so it can
    execute safely in a thread-pool thread without sharing the caller's
    SQLAlchemy session (which is not thread-safe)."""
    from app.db.session import SessionLocal

    thread_db = SessionLocal()
    try:
        return fn(thread_db, *args)
    finally:
        thread_db.close()


logger = logging.getLogger(__name__)

# The company-detail response is expensive to assemble (peer-percentile ranks
# over the whole universe + ~40 queries, ~3.5s cold). The data only changes on
# the daily ingest, so the logged-out layout is cached in Redis with a short
# TTL. Signed-in users get their own key-metrics ordering (resolve_key_metrics),
# so their responses are per-user and never cached here.
_DETAIL_CACHE_TTL_SECONDS = 1800  # 30 min — well under the daily ingest cadence
_DETAIL_CACHE_PREFIX = "company_detail:v1:"
_detail_redis: redis_lib.Redis | None = None


def _detail_cache() -> redis_lib.Redis | None:
    global _detail_redis
    if _detail_redis is None:
        try:
            _detail_redis = redis_lib.from_url(settings.redis_url)
        except redis_lib.RedisError:
            return None
    return _detail_redis


def clear_detail_cache() -> int:
    """Drop all cached company-detail responses. Called after the daily ingest
    refreshes the snapshot, so detail pages reflect new data immediately rather
    than waiting out the TTL. Uses SCAN (not KEYS) so it's safe on a live Redis.
    Returns the number of keys removed."""
    client = _detail_cache()
    if client is None:
        return 0
    removed = 0
    try:
        for key in client.scan_iter(match=f"{_DETAIL_CACHE_PREFIX}*", count=200):
            client.delete(key)
            removed += 1
    except redis_lib.RedisError:
        logger.debug("company_detail cache clear failed")
    return removed


def build_company_detail_cached(
    db: Session, symbol: str, user: Account | None = None
) -> dict | None:
    """build_company_detail with a Redis cache for the logged-out layout.

    Only the anonymous response is cacheable (deterministic default key-metrics
    ordering); a signed-in user's response is built fresh. Cache errors and
    serialization edge-cases fall through to a fresh build, so this can only
    make the endpoint faster, never wrong or unavailable."""
    if user is not None:
        return build_company_detail(db, symbol, user)

    key = f"{_DETAIL_CACHE_PREFIX}{symbol}"
    client = _detail_cache()
    if client is not None:
        try:
            hit = client.get(key)
            if hit:
                return json.loads(hit)
        except (redis_lib.RedisError, ValueError):
            pass

    detail = build_company_detail(db, symbol, None)
    if detail is not None and client is not None:
        try:
            client.set(key, json.dumps(jsonable_encoder(detail)), ex=_DETAIL_CACHE_TTL_SECONDS)
        except (redis_lib.RedisError, TypeError, ValueError):
            logger.debug("company_detail cache set failed for %s", symbol)
    return detail


def build_company_detail(db: Session, symbol: str, user: Account | None = None) -> dict | None:
    company = _company_or_none(db, symbol)
    if company is None:
        return None

    # --- Sequential: observations depends on these three results ---
    financials = build_financials_section(db, symbol)
    shareholding = build_shareholding_section(db, symbol)
    key_metrics = resolve_key_metrics(user, DEFAULT_KEY_METRICS)
    peer_percentiles = build_peer_percentile_section(db, symbol, company, key_metrics)

    # --- Parallel: independent section builders, each with its own session ---
    parallel_tasks = {
        "snapshot": (build_snapshot_section, symbol),
        "key_metrics_section": (build_key_metrics_section, symbol, key_metrics),
        "dupont": (build_dupont_section, symbol),
        "valuation_history": (build_valuation_history_section, symbol),
        "valuation_history_computed": (build_computed_valuation_history, symbol),
        "corporate_actions": (build_corporate_actions_section, symbol),
        "news": (build_news_section, symbol),
        "peers": (build_peers_section, symbol, company),
        "snapshot_extras": (build_snapshot_extras, symbol),
        "dividend_history": (build_dividend_history, symbol),
        "announcements": (build_announcements_section, symbol),
    }

    results: dict = {}
    with ThreadPoolExecutor(max_workers=6) as pool:
        futures = {
            pool.submit(_run_with_fresh_session, fn, *args): name
            for name, (fn, *args) in parallel_tasks.items()
        }
        for future in as_completed(futures):
            results[futures[future]] = future.result()

    return {
        "symbol": company.symbol,
        "name": company.name,
        "sector": company.sector,
        "industry": company.industry,
        "exchange_bse": company.exchange_bse,
        "exchange_nse": company.exchange_nse,
        "listing_date": company.listing_date.isoformat() if company.listing_date else None,
        "snapshot": results["snapshot"],
        "key_metrics": results["key_metrics_section"],
        "financials": financials,
        "dupont": results["dupont"],
        "shareholding": shareholding,
        "valuation_history": results["valuation_history"],
        "valuation_history_computed": results["valuation_history_computed"],
        "corporate_actions": results["corporate_actions"],
        "news": results["news"],
        "peers": results["peers"],
        "peer_percentiles": peer_percentiles,
        "observations": build_observations_section(
            financials["annual"], shareholding["trend"], peer_percentiles, company.industry
        ),
        "roce_observation_threshold_pct": ROCE_OBSERVATION_THRESHOLD_PCT,
        "snapshot_extras": results["snapshot_extras"],
        "dividend_history": results["dividend_history"],
        "announcements": results["announcements"],
    }


def list_all_companies(db: Session) -> list[dict]:
    """Prompt 19 -- the full Nifty 250 roster (symbol, name, industry),
    for the command palette's stock search and any other "pick a
    company by name" UI. A real, dedicated endpoint rather than reusing
    the heatmap/movers payloads: those can legitimately be empty or
    partial during a pricing-data outage, while "which companies does
    this app cover" should stay available regardless. Sourced from
    Company + IndexMembership directly, same real Nifty 250 scoping as
    build_peers_section, ordered by name for a stable, alphabetic
    picker rather than insertion order."""
    rows = (
        db.query(Company.symbol, Company.name, Company.industry)
        .join(IndexMembership, IndexMembership.symbol == Company.symbol)
        .filter(IndexMembership.index_name == INDEX_NAME, IndexMembership.effective_to.is_(None))
        .order_by(Company.name.asc())
        .all()
    )
    return [{"symbol": s, "name": n, "industry": i} for s, n, i in rows]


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
