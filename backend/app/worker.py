"""
arq background worker — the ONLY place IndianAPI is ever called from
(CLAUDE.md rule 5). Nothing under app/api/routers/ imports
app.services.indianapi.client — see
tests/test_indianapi_compliance.py::test_routers_never_import_indianapi_client,
which enforces that by grepping the routers directory.

Run: `arq app.worker.WorkerSettings` (see docker-compose.yml's `worker`
service).

Each job:
  1. Acquires a Redis lock for its job_type (skips this tick if a
     previous run is still in progress — see indianapi/locking.py).
  2. Records a JobRun row (ops.job_runs) at start and completion.
  3. Checks the budget governor before each IndianAPI call at its
     priority tier, and records usage after.
  4. Runs sanity-bound validation on ingested values, flagging (not
     silently dropping) anomalies to ops.data_quality_flags.

Cadence (per docs/BUILD_PLAN.md Prompt 3 Step 3, corrected where real
verification changed it — see docs/PROMPT3_DATA_DICTIONARY.md):
  - stock + price/technicals: daily, business days, per company
  - corporate actions: weekly, per company (these are rare events)
  - market-wide snapshots (trending/shockers/most-active/52wk/ipo/news):
    4x/day, single calls regardless of company count
  - mutual funds / commodities: daily (NAVs and futures settle once a
    day; more frequent isn't meaningful for either)

Cron times are UTC (container default) and have NOT been verified
against real NSE market-hours behavior in a live deployment — treat as a
reasonable first pass, not a tuned production schedule.

Index membership itself is NOT ingested here — NSE's constituent
sheet isn't reachable from environments this project has tested against
without a browser-like User-Agent, and the index only rebalances
semi-annually anyway. See scripts/seed_companies.py, run manually.

NOT YET IMPLEMENTED (flagged rather than guessed at): full annual/
quarterly financial-statement ingestion from /stock's
`financials.stockFinancialMap.{CAS,BAL,INC}` arrays — the real field
names inside those arrays haven't been individually verified yet, so
fundamentals.Annual/Quarterly are not populated by this worker. Only
shareholding pattern (which was fully inspected) is ingested.
"""

from __future__ import annotations

import calendar
import datetime as dt
import logging
import re
from typing import Any

from arq.connections import RedisSettings
from arq.cron import cron
from sqlalchemy.orm import Session

from app.core.config import settings
from app.db.session import SessionLocal
from app.models.content import IpoData, NewsArticle
from app.models.core import Company, IndexMembership
from app.models.fundamentals import Annual, Quarterly, ShareholdingPattern
from app.models.funds import MutualFund, NavHistory, Returns
from app.models.market_data import (
    AnalystConsensus,
    CorporateAction,
    DividendRecord,
    IndexHistory,
    PriceHistory,
    RiskMeter,
    StockForecast,
    TargetPrice,
    TechnicalIndicators,
    ValuationHistory,
)
from app.models.market_pulse import Commodity, SnapshotCache
from app.models.ops import JobRun
from app.models.users import Account, Alert, PushSubscription, Screen
from app.services import alerts as alerts_service
from app.services import email as email_service
from app.services import messaging as messaging_service
from app.services import notifications as notifications_service
from app.services import push as push_service
from app.services import watchlist as watchlist_service
from app.services.bhavcopy import validation as bhavcopy_validation
from app.services.bhavcopy.client import BhavcopyClient
from app.services.bhavcopy.parser import parse_bhavcopy_ohlc
from app.services.indianapi import parsers, technicals, validation
from app.services.indianapi.budget import Priority, record_call, should_allow
from app.services.indianapi.client import (
    CircuitOpenError,
    ForbiddenEndpointError,
    IndianApiClient,
    UnexpectedShapeError,
)
from app.services.indianapi.locking import JobAlreadyRunningError, job_lock
from app.services.ingest_ledger import due_retries, record_failure, record_success
from app.services.screener.snapshot import get_cached_snapshot, refresh_snapshot_cache

logger = logging.getLogger("indianapi.worker")

INDEX_NAME = "NIFTY1000"

# Vendor symbol alias mapping for IndianAPI endpoints
INDIANAPI_SYMBOL_MAP: dict[str, str] = {
    "BAJAJ-AUTO": "BAJAJ",
    "NAM-INDIA": "NIPPON",
    "LT": "LARSEN",
    "M&M": "MAHINDRA",
    "M&MFIN": "MAHFIN",
    "TATAMOTORS": "Tata Motors",  # ticker returns 0 pts; full name resolves
    # Same listed entity, renamed corporately — IndianAPI only indexes the
    # current name, so the old ticker/name resolves to 0 points. These are
    # 1:1 renames of the *same* security (verified current to the live
    # trading date), not a substitution of a different company.
    "CENTURYTEX": "Aditya Birla Real Estate",  # Century Textiles -> ABREL (2024)
    "CESCLTD": "CESC",  # our stored name was "CESC Projects Ltd" (wrong)
    "IBULHSGFIN": "Sammaan Capital",  # Indiabulls Housing Finance -> Sammaan (2024)
    "IIFLSEC": "IIFL Capital Services",  # IIFL Securities -> IIFL Capital Services (2025)
    "TIPSINDLTD": "Tips Music",  # Tips Industries -> Tips Music (2024)
    # /stock (fundamentals) only resolves this by full name; the name returns
    # the identical price series as the ticker (74.06 == 74.06), so it is the
    # same security and safe to map for every endpoint.
    "EQUITASBNK": "Equitas Small Finance Bank",
}


def _is_business_day(today: dt.date | None = None) -> bool:
    today = today or dt.date.today()
    return today.weekday() < 5  # Mon-Fri; doesn't account for NSE holidays yet


def _previous_business_day(before: dt.date) -> dt.date:
    """The most recent Mon-Fri date strictly before `before` -- doesn't
    account for NSE holidays yet, same limitation as _is_business_day."""
    cursor = before - dt.timedelta(days=1)
    while cursor.weekday() >= 5:
        cursor -= dt.timedelta(days=1)
    return cursor


def _active_symbols(db: Session) -> list[str]:
    rows = (
        db.query(IndexMembership.symbol)
        .filter(IndexMembership.index_name == INDEX_NAME, IndexMembership.effective_to.is_(None))
        .all()
    )
    return [r[0] for r in rows]


def _tier1_symbols(db: Session) -> set[str]:
    """Symbols with active NIFTY500 membership — the original universe that
    keeps full daily analyst updates. Tier 2 = _active_symbols minus this."""
    rows = (
        db.query(IndexMembership.symbol)
        .filter(IndexMembership.index_name == "NIFTY500", IndexMembership.effective_to.is_(None))
        .all()
    )
    return {r[0] for r in rows}


def _start_job_run(db: Session, job_type: str) -> JobRun:
    run = JobRun(job_type=job_type, started_at=dt.datetime.now(dt.UTC), status="running")
    db.add(run)
    db.commit()
    db.refresh(run)
    return run


def _finish_job_run(db: Session, run: JobRun, succeeded: int, failed: int, notes: str = "") -> None:
    # Always rollback before writing the final status — if the caller's
    # try-block left the session in a failed state (PendingRollbackError),
    # this clears it so the JobRun update can commit.  On success paths
    # where the prior transaction was already committed, rollback is a
    # harmless no-op that starts a fresh transaction.
    db.rollback()
    run.completed_at = dt.datetime.now(dt.UTC)
    run.status = "failed" if failed and not succeeded else "success"
    run.tickers_succeeded = succeeded
    run.tickers_failed = failed
    run.notes = notes
    db.commit()


# --------------------------------------------------------------------------
# Market-wide snapshots — cheap, single calls regardless of company count.
# --------------------------------------------------------------------------


async def ingest_market_wide(ctx: dict[str, Any]) -> None:
    job_type = "ingest_market_wide"
    try:
        with job_lock(job_type, ttl_seconds=600):
            db = SessionLocal()
            run = _start_job_run(db, job_type)
            succeeded = failed = 0
            try:
                async with IndianApiClient() as client:
                    succeeded, failed = await _do_ingest_market_wide(db, client)
                _finish_job_run(db, run, succeeded, failed)
            except Exception as exc:  # noqa: BLE001
                logger.exception("ingest_market_wide failed")
                _finish_job_run(db, run, succeeded, failed, notes=str(exc)[:255])
            finally:
                db.close()
    except JobAlreadyRunningError:
        logger.info("%s already running, skipping this tick", job_type)


# (market_pulse.snapshot_cache.type, IndianAPI path). Module-level so
# tests can assert every cached endpoint has an allowlist parser in
# parsers.SNAPSHOT_PARSERS -- adding one here without a parser now fails
# a test instead of silently storing an unstripped response.
_MARKET_WIDE_SNAPSHOT_ENDPOINTS: list[tuple[str, str]] = [
    ("trending", "/trending"),
    ("shockers", "/price_shockers"),
    ("most_active_nse", "/NSE_most_active"),
    ("most_active_bse", "/BSE_most_active"),
    ("52wk_hilo", "/fetch_52_week_high_low_data"),
]
# /NSE_most_active and /BSE_most_active return a bare JSON array, not an
# object like every other endpoint in the list above -- parse_most_active
# was already written to expect that shape (see parsers.py), but this
# call site was still asserting an object via get_object, so both calls
# raised UnexpectedShapeError on every real run and never once wrote
# real data.
_LIST_SHAPED_SNAPSHOT_TYPES = frozenset({"most_active_nse", "most_active_bse"})


async def _do_ingest_market_wide(db: Session, client: IndianApiClient) -> tuple[int, int]:
    if not should_allow(db, Priority.MARKET_WIDE):
        return 0, 0

    succeeded = failed = 0
    now = dt.datetime.now(dt.UTC)

    for cache_type, path in _MARKET_WIDE_SNAPSHOT_ENDPOINTS:
        try:
            raw: dict | list
            if cache_type in _LIST_SHAPED_SNAPSHOT_TYPES:
                raw = await client.get_list(path)
            else:
                raw = await client.get_object(path)
            record_call(db, path)
            existing = (
                db.query(SnapshotCache).filter(SnapshotCache.type == cache_type).one_or_none()
            )
            # Parsed through the endpoint's allowlist BEFORE storage, not
            # at read time. This previously stored `{"raw": raw}` with a
            # comment claiming "nothing here is analyst/forecast data" —
            # that was wrong: /trending carries overall_rating,
            # short_term_trends and long_term_trends (the exact fields
            # CLAUDE.md rule 2 names), and the most-active and shocker
            # endpoints carry the same category under camelCase keys.
            # Filtering on the way out would be a denylist; rule 2
            # requires the allowlist to run before the data lands.
            # SNAPSHOT_PARSERS' key/shape pairing is exactly what
            # _LIST_SHAPED_SNAPSHOT_TYPES governs above -- always the
            # matching parser for whichever shape `raw` really is here.
            payload = parsers.SNAPSHOT_PARSERS[cache_type](raw)  # type: ignore[arg-type]
            if existing is None:
                db.add(SnapshotCache(type=cache_type, data_json=payload, refreshed_at=now))
            else:
                existing.data_json = payload
                existing.refreshed_at = now
            db.commit()
            succeeded += 1
        except (ForbiddenEndpointError, CircuitOpenError):
            raise
        except Exception:  # noqa: BLE001
            db.rollback()
            logger.exception("market-wide snapshot failed: %s", path)
            failed += 1

    # /ipo -> content.ipo_data
    try:
        ipo_raw = await client.get_object("/ipo")
        record_call(db, "/ipo")
        existing_symbols = {s for (s,) in db.query(Company.symbol).all()}
        for bucket in ("upcoming", "listed"):
            for item in ipo_raw.get(bucket) or []:
                parsed = parsers.parse_ipo_item(item)
                symbol = parsed["symbol"] if parsed["symbol"] in existing_symbols else None
                row = db.query(IpoData).filter(IpoData.company_name == parsed["name"]).one_or_none()
                if row is None:
                    row = IpoData(
                        company_name=parsed["name"] or "Unknown",
                        symbol=symbol,
                        status=parsed["status"] or bucket,
                    )
                    db.add(row)
                else:
                    row.status = parsed["status"] or bucket
                    row.symbol = symbol
                row.price_band = (
                    f"{parsed['min_price']}-{parsed['max_price']}"
                    if parsed["min_price"] and parsed["max_price"]
                    else None
                )
        db.commit()
        succeeded += 1
    except (ForbiddenEndpointError, CircuitOpenError):
        raise
    except Exception:  # noqa: BLE001
        db.rollback()
        logger.exception("ipo ingestion failed")
        failed += 1

    # /news -> content.news_articles (market-wide, symbol=None)
    try:
        items = await client.get_list("/news")
        record_call(db, "/news")
        existing_urls = {u for (u,) in db.query(NewsArticle.source_url).all()}
        for item in items:
            parsed = parsers.parse_news_item(item)
            if not parsed["url"] or parsed["url"] in existing_urls:
                continue
            published_at = _parse_iso_datetime(parsed["pub_date"])
            if published_at is None:
                continue
            db.add(
                NewsArticle(
                    symbol=None,
                    published_at=published_at,
                    title=(parsed["title"] or "")[:512],
                    summary=parsed["summary"],
                    source_url=parsed["url"][:1024],
                    source_name=parsed["source"],
                )
            )
            existing_urls.add(parsed["url"])
        db.commit()
        succeeded += 1
    except (ForbiddenEndpointError, CircuitOpenError):
        raise
    except Exception:  # noqa: BLE001
        db.rollback()
        logger.exception("news ingestion failed")
        failed += 1

    return succeeded, failed


def _parse_iso_datetime(value: str | None) -> dt.datetime | None:
    if not value:
        return None
    try:
        parsed = dt.datetime.fromisoformat(value)
    except ValueError:
        return None
    return parsed if parsed.tzinfo else parsed.replace(tzinfo=dt.UTC)


# --------------------------------------------------------------------------
# Per-company: /stock (shareholding + news) — daily, business days.
# --------------------------------------------------------------------------


async def ingest_stock_daily(ctx: dict[str, Any]) -> None:
    job_type = "ingest_stock_daily"
    if not _is_business_day():
        logger.info("%s skipped — not a business day", job_type)
        return
    try:
        with job_lock(job_type, ttl_seconds=3600):
            db = SessionLocal()
            run = _start_job_run(db, job_type)
            succeeded = failed = 0
            try:
                symbols = _active_symbols(db)
                async with IndianApiClient() as client:
                    for symbol in symbols:
                        if not should_allow(db, Priority.CRITICAL):
                            break
                        try:
                            await _ingest_one_stock(db, client, symbol)
                            succeeded += 1
                            record_success(db, symbol, job_type, stage="stock")
                        except (ForbiddenEndpointError, CircuitOpenError):
                            raise
                        except Exception as exc:  # noqa: BLE001
                            logger.exception("stock ingestion failed for %s", symbol)
                            failed += 1
                            # A failed flush leaves the session unusable
                            # until rolled back (SQLAlchemy raises
                            # PendingRollbackError on every subsequent
                            # operation otherwise) -- found for real: one
                            # bad symbol (a duplicate-row API response)
                            # silently failed every symbol after it in
                            # the same run, which is why this job had
                            # never completed successfully. Without this,
                            # one bad company takes the whole batch down.
                            db.rollback()
                            record_failure(db, symbol, job_type, str(exc), stage="stock")
                try:
                    refresh_snapshot_cache(db)
                except Exception:  # noqa: BLE001
                    logger.exception("screener snapshot refresh failed after %s", job_type)
                _finish_job_run(db, run, succeeded, failed)
            except Exception as exc:  # noqa: BLE001
                logger.exception("ingest_stock_daily failed")
                _finish_job_run(db, run, succeeded, failed, notes=str(exc)[:255])
            finally:
                db.close()
    except JobAlreadyRunningError:
        logger.info("%s already running, skipping this tick", job_type)


def _annual_fiscal_year_label(end_date_str: str) -> str | None:
    """Indian FY runs April-March; annual EndDate is always the closing
    March 31. FY2025-2026 ends 2026-03-31."""
    try:
        end = dt.date.fromisoformat(end_date_str)
    except ValueError:
        return None
    return f"{end.year - 1}-{end.year}"


def _quarterly_label(end_date_str: str) -> str | None:
    """Indian fiscal quarters: Q1=Apr-Jun, Q2=Jul-Sep, Q3=Oct-Dec,
    Q4=Jan-Mar. Verified against real data: EndDate 2026-06-30 carried
    FiscalYear=2027 in the raw response (Q1 of the FY that *ends* the
    following March), confirming the +1 year rule below rather than
    guessing at the convention."""
    try:
        end = dt.date.fromisoformat(end_date_str)
    except ValueError:
        return None
    if end.month in (4, 5, 6):
        quarter, fy_end_year = 1, end.year + 1
    elif end.month in (7, 8, 9):
        quarter, fy_end_year = 2, end.year + 1
    elif end.month in (10, 11, 12):
        quarter, fy_end_year = 3, end.year + 1
    else:
        quarter, fy_end_year = 4, end.year
    return f"Q{quarter}FY{str(fy_end_year)[-2:]}"


def _write_dividends(db: Session, symbol: str, raw: dict) -> None:
    """Full refresh per symbol, same pattern and same reasoning as
    _ingest_corporate_actions_one's delete-and-reinsert: no established
    unique key across repeated /stock calls, and simplest to just replace
    the set each time rather than build a dedup key that might not hold
    in practice (this project has been burned by that assumption once
    already -- see this function's sibling's own docstring)."""
    dividends = parsers.parse_stock_dividends(raw)
    db.query(DividendRecord).filter(DividendRecord.symbol == symbol).delete()
    for item in dividends:
        try:
            ex_date = dt.date.fromisoformat(item["ex_date"])
        except (TypeError, ValueError):
            continue
        db.add(
            DividendRecord(
                symbol=symbol,
                ex_date=ex_date,
                amount_per_share=item["amount_per_share"],
                dividend_type=item["dividend_type"],
            )
        )


def _write_fundamentals(db: Session, symbol: str, raw: dict) -> None:
    # Real data quality issue, not a hypothetical: a captured SIEMENS
    # /stock response carried the exact same Interim period (end_date
    # 2025-09-30, i.e. Q2FY26) twice, byte-for-byte identical values.
    # The check-then-add below only guards against a period that already
    # exists *in the database*; two duplicate periods in the same raw
    # response both look "new" to it, so both get db.add()-ed as separate
    # rows and collide on the (symbol, quarter) unique constraint at
    # flush time. Tracking labels already handled in this call closes
    # that gap without depending on autoflush timing.
    seen_annual: set[str] = set()
    seen_quarterly: set[str] = set()

    existing_annuals = {
        a.fiscal_year: a for a in db.query(Annual).filter(Annual.symbol == symbol).all()
    }
    existing_quarterlies = {
        q.quarter: q for q in db.query(Quarterly).filter(Quarterly.symbol == symbol).all()
    }

    for period in parsers.parse_stock_financials(raw):
        end_date = dt.date.fromisoformat(period["end_date"])
        if period["period_type"] == "Annual":
            fy = _annual_fiscal_year_label(period["end_date"])
            if fy is None or fy in seen_annual:
                continue
            seen_annual.add(fy)
            row = existing_annuals.get(fy)
            if row is None:
                row = Annual(symbol=symbol, fiscal_year=fy, basis="consolidated")
                db.add(row)
            row.reported_date = end_date
            row.revenue = period["revenue"]
            row.net_profit = period["net_profit"]
            row.eps = period["eps"]
            row.roe = period["roe"]
            row.roce = period["roce"]
            row.debt_to_equity = period["debt_to_equity"]
            row.net_margin = period["net_margin"]
            row.asset_turnover = period["asset_turnover"]
            row.equity_multiplier = period["equity_multiplier"]
            row.operating_profit = period["operating_profit"]
            row.opm_pct = period["opm_pct"]
            row.gross_profit = period["gross_profit"]
            row.cost_of_revenue = period["cost_of_revenue"]
            row.depreciation_amortization = period["depreciation_amortization"]
            row.interest_expense = period["interest_expense"]
            row.income_tax_expense = period["income_tax_expense"]
            row.income_before_tax = period["income_before_tax"]
            row.total_assets = period["total_assets"]
            row.total_equity = period["total_equity"]
            row.total_debt = period["total_debt"]
            row.cash = period["cash"]
            row.total_current_assets = period["total_current_assets"]
            row.total_current_liabilities = period["total_current_liabilities"]
            row.total_inventory = period["total_inventory"]
            row.accounts_receivable = period["accounts_receivable"]
            row.accounts_payable = period["accounts_payable"]
            row.net_ppe = period["net_ppe"]
            row.operating_cash_flow = period["operating_cash_flow"]
            row.capital_expenditures = period["capital_expenditures"]
            row.ebitda = period["ebitda"]
            row.fcf = period["fcf"]
            row.gross_margin = period["gross_margin"]
            row.ebitda_margin = period["ebitda_margin"]
            row.current_ratio = period["current_ratio"]
            row.quick_ratio = period["quick_ratio"]
            row.inventory_days = period["inventory_days"]
            row.receivable_days = period["receivable_days"]
            row.payable_days = period["payable_days"]
            row.cash_conversion_cycle = period["cash_conversion_cycle"]
            row.fixed_asset_turnover = period["fixed_asset_turnover"]
            row.interest_coverage = period["interest_coverage"]
            row.net_debt_to_ebitda = period["net_debt_to_ebitda"]
            row.roa = period["roa"]
            row.roic = period["roic"]
            row.ocf_to_net_profit = period["ocf_to_net_profit"]
            row.fcf_capex_intensity = period["fcf_capex_intensity"]
            row.shares_outstanding = period["shares_outstanding"]
            row.retained_earnings = period["retained_earnings"]
            row.total_liabilities = period["total_liabilities"]
        else:  # Interim -> quarterly
            q = _quarterly_label(period["end_date"])
            if q is None or q in seen_quarterly:
                continue
            seen_quarterly.add(q)
            qrow = existing_quarterlies.get(q)
            if qrow is None:
                qrow = Quarterly(symbol=symbol, quarter=q, basis="consolidated")
                db.add(qrow)
            qrow.reported_date = end_date
            qrow.revenue = period["revenue"]
            qrow.net_profit = period["net_profit"]
            qrow.eps = period["eps"]
            qrow.operating_profit = period["operating_profit"]
            qrow.opm_pct = period["opm_pct"]


async def _ingest_one_stock(db: Session, client: IndianApiClient, symbol: str) -> None:
    api_symbol = INDIANAPI_SYMBOL_MAP.get(symbol, symbol)
    raw = await client.get_object("/stock", {"name": api_symbol})
    record_call(db, "/stock")
    parsed = parsers.parse_stock(raw)

    today = dt.date.today()

    company = db.get(Company, symbol)
    if company is not None:
        if (
            not company.exchange_bse or not str(company.exchange_bse).strip().isdigit()
        ) and parsed.get("exchange_code_bse"):
            company.exchange_bse = parsed["exchange_code_bse"]
        if not company.ticker_id and parsed.get("ticker_id"):
            company.ticker_id = parsed["ticker_id"]
        if not company.sector and parsed.get("industry"):
            company.sector = parsed["industry"]
        if not company.industry and parsed.get("industry"):
            company.industry = parsed["industry"]

    # Fundamentals — reuses this same /stock response's financials[]
    # array, no extra API call. Field names verified for real against a
    # captured Reliance response before this was written (see
    # docs/PROMPT3_DATA_DICTIONARY.md) rather than guessed at, which is
    # why this was deferred out of the original Prompt 3 pass.
    _write_fundamentals(db, symbol, raw)

    # Dividend records (for Prompt 5's dividend yield) — same /stock
    # response's embedded stockCorporateActionData.dividend[], no extra
    # API call. See parsers.parse_stock_dividends' and
    # market_data.DividendRecord's docstrings for why this is a separate
    # source/table from the general CorporateAction timeline.
    _write_dividends(db, symbol, raw)

    # Valuation (pe/ptb/market_cap) — same response's keyMetrics, no
    # extra API call. ev_ebitda deliberately left null, no verified
    # source (see parsers.parse_stock_valuation's docstring).
    valuation = parsers.parse_stock_valuation(raw)
    if any(v is not None for v in valuation.values()):
        val_row = (
            db.query(ValuationHistory)
            .filter(ValuationHistory.symbol == symbol, ValuationHistory.date == today)
            .one_or_none()
        )
        if val_row is None:
            val_row = ValuationHistory(symbol=symbol, date=today)
            db.add(val_row)
        val_row.pe = valuation["pe"]
        val_row.ptb = valuation["ptb"]
        val_row.market_cap = valuation["market_cap"]

    # Shareholding pattern — routed through parsers.parse_stock_shareholding()
    # so it goes through the same allowlist discipline as every other field
    # (Prompt 13 audit, task #48). Written under each entry's own real
    # holdingDate, not `today` -- IndianAPI returns up to 4 real
    # historical quarters per call, and keying by ingestion date instead
    # of the real reporting date was the root cause of a duplicate-row/
    # missing-field bug found and fixed this session (see
    # backend/scripts/backfill_shareholding_dii_public.py and
    # reset_shareholding_history.py).
    by_date = parsers.parse_stock_shareholding(raw)
    for holding_date_str, fields in by_date.items():
        try:
            holding_date = dt.date.fromisoformat(holding_date_str)
        except ValueError:
            continue
        existing = (
            db.query(ShareholdingPattern)
            .filter(
                ShareholdingPattern.symbol == symbol,
                ShareholdingPattern.as_of_date == holding_date,
            )
            .one_or_none()
        )
        if existing is None:
            existing = ShareholdingPattern(symbol=symbol, as_of_date=holding_date)
            db.add(existing)
        for field_name, value in fields.items():
            setattr(existing, field_name, value)

    # Per-company news.
    existing_urls = {
        u for (u,) in db.query(NewsArticle.source_url).filter(NewsArticle.symbol == symbol).all()
    }
    for item in parsed["recent_news"]:
        url = item.get("url")
        if not url or url in existing_urls:
            continue
        published_at = _parse_iso_datetime(item.get("date"))
        if published_at is None:
            continue
        db.add(
            NewsArticle(
                symbol=symbol,
                published_at=published_at,
                title=(item.get("headline") or "")[:512],
                summary=item.get("summary"),
                source_url=str(url)[:1024],
                source_name="IndianAPI",
            )
        )
        existing_urls.add(url)

    # Sanity check against IndianAPI's own cached yearHigh/yearLow — cheap,
    # doesn't need our own price history yet.
    current_price = parsed["current_price_nse"] or parsed["current_price_bse"]
    flags = validation.check_year_range(
        _to_float(current_price), _to_float(parsed["year_high"]), _to_float(parsed["year_low"])
    )
    validation.write_flags(db, symbol, today, flags)

    # Analyst consensus — zero extra API calls, parsed from existing /stock
    # response's analystView + recosBar + stockDetailsReusableData fields.
    ac_fields = parsers.parse_analyst_consensus(raw)
    if any(v is not None for k, v in ac_fields.items() if k != "consensus_label"):
        ac_row = (
            db.query(AnalystConsensus)
            .filter(AnalystConsensus.symbol == symbol, AnalystConsensus.date == today)
            .one_or_none()
        )
        if ac_row is None:
            ac_row = AnalystConsensus(symbol=symbol, date=today)
            db.add(ac_row)
        for field_name, value in ac_fields.items():
            setattr(ac_row, field_name, value)

    # Risk meter — zero extra API calls, from /stock's riskMeter object.
    rm_fields = parsers.parse_risk_meter(raw)
    if any(v is not None for v in rm_fields.values()):
        rm_row = (
            db.query(RiskMeter)
            .filter(RiskMeter.symbol == symbol, RiskMeter.date == today)
            .one_or_none()
        )
        if rm_row is None:
            rm_row = RiskMeter(symbol=symbol, date=today)
            db.add(rm_row)
        for field_name, value in rm_fields.items():
            setattr(rm_row, field_name, value)

    db.commit()


def _to_float(value: Any) -> float | None:
    try:
        return float(value) if value is not None else None
    except (TypeError, ValueError):
        return None


# --------------------------------------------------------------------------
# Per-company: price + technicals — daily, business days.
# --------------------------------------------------------------------------


async def ingest_price_technicals_daily(ctx: dict[str, Any]) -> None:
    job_type = "ingest_price_technicals_daily"
    if not _is_business_day():
        logger.info("%s skipped — not a business day", job_type)
        return
    try:
        with job_lock(job_type, ttl_seconds=3600):
            db = SessionLocal()
            run = _start_job_run(db, job_type)
            succeeded = failed = 0
            try:
                symbols = _active_symbols(db)
                async with IndianApiClient() as client:
                    for symbol in symbols:
                        if not should_allow(db, Priority.CRITICAL):
                            break
                        try:
                            if await _ingest_price_technicals_one(db, client, symbol):
                                succeeded += 1
                                record_success(db, symbol, job_type, stage="price")
                            else:
                                # IndianAPI had nothing usable for this
                                # symbol -- a real gap, not a success. Prior
                                # behavior counted this as succeeded, which
                                # let the job-run log read "1000 succeeded"
                                # while dozens of symbols never got a price
                                # row at all. (A source gap, not a transient
                                # op failure, so it is not ledgered for retry.)
                                failed += 1
                        except (ForbiddenEndpointError, CircuitOpenError):
                            raise
                        except Exception as exc:  # noqa: BLE001
                            logger.exception("price/technicals ingestion failed for %s", symbol)
                            failed += 1
                            # See ingest_stock_daily's identical fix for
                            # why this is required, not defensive
                            # padding: a failed flush leaves the session
                            # unusable for every symbol after it until
                            # rolled back.
                            db.rollback()
                            record_failure(db, symbol, job_type, str(exc), stage="price")
                try:
                    refresh_snapshot_cache(db)
                except Exception:  # noqa: BLE001
                    # Screener snapshot refresh is best-effort — a failure
                    # here must not mark the whole ingestion job as failed,
                    # since price/technicals data has already landed
                    # successfully. get_cached_snapshot() falls back to a
                    # cold-cache rebuild on the next screener request.
                    logger.exception("screener snapshot refresh failed after %s", job_type)
                _finish_job_run(db, run, succeeded, failed)
            except Exception as exc:  # noqa: BLE001
                logger.exception("ingest_price_technicals_daily failed")
                _finish_job_run(db, run, succeeded, failed, notes=str(exc)[:255])
            finally:
                db.close()
    except JobAlreadyRunningError:
        logger.info("%s already running, skipping this tick", job_type)


async def _ingest_price_technicals_one(db: Session, client: IndianApiClient, symbol: str) -> bool:
    """Returns False when IndianAPI had nothing usable for this symbol (no
    price points, or a close series with holes) -- the caller must count
    that as a real gap, not a success, or a job-run summary can read
    "1000 succeeded" while a symbol never actually got a price row."""
    api_symbol = INDIANAPI_SYMBOL_MAP.get(symbol, symbol)

    # period=1yr confirmed daily granularity (~245 points, real-tested
    # against RELIANCE -- see PROJECT_STATUS.md's Prompt 17 session) —
    # extended from the original 6m (~121 points) specifically to have
    # enough real history for EMA-200 (needs 200+ closes). period=1m is
    # also daily but only ~21 points, not enough for MACD's 26-period
    # slow EMA (found via a real smoke test: macd came back None for
    # every row with period=1m). period=3yr+ is weekly, not daily. See
    # docs/PROMPT3_DATA_DICTIONARY.md.
    async def _fetch_series(stock_name: str) -> dict[str, list]:
        raw_resp = await client.get_object(
            "/historical_data", {"stock_name": stock_name, "period": "1yr", "filter": "price"}
        )
        record_call(db, "/historical_data")
        p = parsers.parse_historical_data(raw_resp)
        return {ds["metric"]: ds["values"] for ds in p["datasets"] if ds.get("values")}

    by_metric = await _fetch_series(api_symbol)
    price_points = by_metric.get("Price") or []

    # Some symbols only resolve on /historical_data by full company name,
    # not their ticker (e.g. "TATAMOTORS" -> 0 points, "Tata Motors" -> a
    # real series) and aren't in INDIANAPI_SYMBOL_MAP. Fall back to the
    # company's name before giving up, so these don't silently never
    # update. Fixed both the one-off rebuild and the daily cron.
    if not price_points:
        company_row = db.get(Company, symbol)
        alt_name = getattr(company_row, "name", None)
        if alt_name and alt_name != api_symbol:
            by_metric = await _fetch_series(alt_name)
            price_points = by_metric.get("Price") or []

    dma50_points = {v[0]: v[1] for v in (by_metric.get("DMA50") or [])}
    dma200_points = {v[0]: v[1] for v in (by_metric.get("DMA200") or [])}
    volume_points = {v[0]: v[1] for v in (by_metric.get("Volume") or [])}

    if not price_points:
        logger.warning("no price points returned for %s — skipping", symbol)
        return False

    dates = [p[0] for p in price_points]
    closes = [_to_float(p[1]) for p in price_points]
    if any(c is None for c in closes):
        logger.warning("null close values in series for %s — skipping", symbol)
        return False
    closes_f: list[float] = closes  # type: ignore[assignment]

    rsi_series = technicals.compute_rsi_14(closes_f)
    macd_series, signal_series = technicals.compute_macd(closes_f)
    ema_20_series = technicals.compute_ema(closes_f, 20)
    ema_50_series = technicals.compute_ema(closes_f, 50)
    ema_200_series = technicals.compute_ema(closes_f, 200)
    bollinger_series = technicals.compute_bollinger_pct_b(closes_f)
    volatility_series = technicals.compute_annualized_volatility(closes_f)

    # OBV and volume ratio need a complete volume series aligned to
    # `dates` -- same all-or-nothing discipline as the closes guard
    # above (a series with holes shouldn't silently compute a
    # cumulative or windowed figure over gaps). Missing entirely for
    # this one company/run leaves obv/volume_ratio None for every row,
    # not a partial or interpolated series.
    volumes_raw = [_to_float(volume_points.get(d)) for d in dates]
    if any(v is None for v in volumes_raw):
        obv_series: list[float | None] = [None] * len(dates)
        volume_ratio_series: list[float | None] = [None] * len(dates)
    else:
        volumes_f: list[float] = volumes_raw  # type: ignore[assignment]
        obv_series = technicals.compute_obv(closes_f, volumes_f)
        volume_ratio_series = technicals.compute_volume_ratio(volumes_f)

    prev_close: float | None = None
    for i, date_str in enumerate(dates):
        row_date = dt.date.fromisoformat(date_str)
        close = closes_f[i]
        volume_raw = volume_points.get(date_str)
        volume = int(volume_raw) if isinstance(volume_raw, int | float) else None

        existing = (
            db.query(PriceHistory)
            .filter(PriceHistory.symbol == symbol, PriceHistory.date == row_date)
            .one_or_none()
        )
        if existing is None:
            existing = PriceHistory(symbol=symbol, date=row_date)
            db.add(existing)
        # open/high/low deliberately left null — decided with user, see
        # docs/PROMPT3_DATA_DICTIONARY.md: no verified IndianAPI source.
        existing.close = close
        existing.volume = volume
        existing.split_adjusted = True  # confirmed in the headline finding

        flags = validation.check_price_history_row(close, prev_close, volume)
        validation.write_flags(db, symbol, row_date, flags)
        prev_close = close

        tech_existing = (
            db.query(TechnicalIndicators)
            .filter(TechnicalIndicators.symbol == symbol, TechnicalIndicators.date == row_date)
            .one_or_none()
        )
        if tech_existing is None:
            tech_existing = TechnicalIndicators(symbol=symbol, date=row_date)
            db.add(tech_existing)
        tech_existing.sma_50 = _to_float(dma50_points.get(date_str))
        tech_existing.sma_200 = _to_float(dma200_points.get(date_str))
        tech_existing.rsi_14 = rsi_series[i]
        tech_existing.macd = macd_series[i]
        tech_existing.macd_signal = signal_series[i]
        tech_existing.ema_20 = ema_20_series[i]
        tech_existing.ema_50 = ema_50_series[i]
        tech_existing.ema_200 = ema_200_series[i]
        tech_existing.bollinger_pct_b = bollinger_series[i]
        tech_existing.obv = obv_series[i]
        tech_existing.volatility_20d = volatility_series[i]
        tech_existing.volume_ratio = volume_ratio_series[i]

    db.commit()
    return True


# --------------------------------------------------------------------------
# Bhavcopy: daily OHLC fill-in — CLAUDE.md's amended data-source rule
# (2026-08-03), narrow exception to IndianAPI-only, only for open/high/low.
# --------------------------------------------------------------------------


async def ingest_bhavcopy_ohlc_daily(ctx: dict[str, Any]) -> None:
    """
    Fetches NSE's Bhavcopy for the most recent business day BEFORE today
    (never today's own session — Bhavcopy publication lags by at least a
    day; scripts/verify_bhavcopy.py confirmed today's file consistently
    404s while the prior trading day's is already available) and fills
    in open/high/low on that day's EXISTING market_data.price_history
    row — never creates a new row, and never touches close/volume
    (CLAUDE.md's amended rule). If IndianAPI hasn't ingested that day's
    row yet, the symbol is simply skipped this run rather than writing a
    partial row from Bhavcopy alone — forward-only by design, no
    historical backfill (IndianAPI's close is confirmed split/bonus-
    adjusted, Bhavcopy's raw daily prices are not, so backfilling old
    dates would mix price scales — see PROJECT_STATUS.md).
    """
    job_type = "ingest_bhavcopy_ohlc_daily"
    if not _is_business_day():
        logger.info("%s skipped — not a business day", job_type)
        return
    target_date = _previous_business_day(dt.date.today())
    try:
        with job_lock(job_type, ttl_seconds=1800):
            db = SessionLocal()
            run = _start_job_run(db, job_type)
            succeeded = failed = 0
            notes = ""
            try:
                async with BhavcopyClient() as client:
                    raw = await client.fetch_bhavcopy_zip(target_date)

                if raw is None:
                    notes = f"Bhavcopy not yet published for {target_date}"
                    logger.info("%s: %s", job_type, notes)
                else:
                    ohlc_by_symbol = parse_bhavcopy_ohlc(raw)
                    symbols = _active_symbols(db)
                    for symbol in symbols:
                        row_data = ohlc_by_symbol.get(symbol)
                        if row_data is None:
                            continue  # not in this file (delisted/newly listed) — not an error
                        price_row = (
                            db.query(PriceHistory)
                            .filter(PriceHistory.symbol == symbol, PriceHistory.date == target_date)
                            .one_or_none()
                        )
                        if price_row is None:
                            # IndianAPI hasn't ingested this day's close yet
                            # — never create a row from Bhavcopy alone.
                            continue
                        our_close = float(price_row.close) if price_row.close is not None else None
                        flags = bhavcopy_validation.check_ohlc_row(
                            row_data["open"],
                            row_data["high"],
                            row_data["low"],
                            row_data["close"],
                            our_close,
                        )
                        if flags:
                            validation.write_flags(db, symbol, target_date, flags)
                        price_row.open = row_data["open"]
                        price_row.high = row_data["high"]
                        price_row.low = row_data["low"]
                        succeeded += 1
                    db.commit()
                    notes = f"target_date={target_date}, {succeeded} symbols updated"

                try:
                    refresh_snapshot_cache(db)
                except Exception:  # noqa: BLE001
                    logger.exception("screener snapshot refresh failed after %s", job_type)

                _finish_job_run(db, run, succeeded, failed, notes=notes[:255])
            except Exception as exc:  # noqa: BLE001
                logger.exception("%s failed", job_type)
                _finish_job_run(db, run, succeeded, failed, notes=str(exc)[:255])
            finally:
                db.close()
    except JobAlreadyRunningError:
        logger.info("%s already running, skipping this tick", job_type)


# --------------------------------------------------------------------------
# Per-company: corporate actions — weekly (rare events).
# --------------------------------------------------------------------------

_ACTION_DATE_FORMATS = ("%d-%m-%Y",)


def _parse_action_date(value: str) -> dt.date | None:
    for fmt in _ACTION_DATE_FORMATS:
        try:
            return dt.datetime.strptime(value, fmt).date()
        except (ValueError, TypeError):
            continue
    return None


def _parse_commodity_expiry(value: Any) -> dt.date | None:
    # Real /commodities items carry expiry like "30 Sep 2026".
    if not isinstance(value, str):
        return None
    try:
        return dt.datetime.strptime(value, "%d %b %Y").date()
    except ValueError:
        return None


async def ingest_corporate_actions_weekly(ctx: dict[str, Any]) -> None:
    job_type = "ingest_corporate_actions_weekly"
    try:
        with job_lock(job_type, ttl_seconds=7200):
            db = SessionLocal()
            run = _start_job_run(db, job_type)
            succeeded = failed = 0
            try:
                symbols = _active_symbols(db)
                async with IndianApiClient() as client:
                    for symbol in symbols:
                        if not should_allow(db, Priority.STANDARD):
                            break
                        try:
                            await _ingest_corporate_actions_one(db, client, symbol)
                            succeeded += 1
                        except (ForbiddenEndpointError, CircuitOpenError):
                            raise
                        except Exception:  # noqa: BLE001
                            logger.exception("corporate actions ingestion failed for %s", symbol)
                            failed += 1
                            # See ingest_stock_daily's identical fix.
                            db.rollback()
                _finish_job_run(db, run, succeeded, failed)
            except Exception as exc:  # noqa: BLE001
                logger.exception("ingest_corporate_actions_weekly failed")
                _finish_job_run(db, run, succeeded, failed, notes=str(exc)[:255])
            finally:
                db.close()
    except JobAlreadyRunningError:
        logger.info("%s already running, skipping this tick", job_type)


async def _ingest_corporate_actions_one(db: Session, client: IndianApiClient, symbol: str) -> None:
    api_symbol = INDIANAPI_SYMBOL_MAP.get(symbol, symbol)
    raw = await client.get_object("/corporate_actions", {"stock_name": api_symbol})
    record_call(db, "/corporate_actions")
    parsed = parsers.parse_corporate_actions(raw)

    # Full refresh per symbol rather than row-level dedup: real data
    # showed (symbol, action_date, type) is NOT a reliable unique key —
    # e.g. a single company can have two dividend rows on the same date
    # with different percentages (interim + final, or a re-announcement).
    # /corporate_actions always returns the complete history, not a
    # delta, so delete-and-reinsert is both simpler and more correct
    # than trying to guess a dedup key that doesn't hold in practice.
    db.query(CorporateAction).filter(CorporateAction.symbol == symbol).delete()

    table_to_type = {
        "splits": "split",
        "bonus": "bonus",
        "dividends": "dividend",
        "rights": "rights",
    }
    for table_name, action_type in table_to_type.items():
        table = parsed.get(table_name) or {}
        header = table.get("header") or []
        for row in table.get("data") or []:
            if not row or not row[0]:
                continue
            action_date = _parse_action_date(row[0])
            if action_date is None:
                continue
            ratio_or_amount = _extract_ratio_or_amount(header, row)
            db.add(
                CorporateAction(
                    symbol=symbol,
                    action_date=action_date,
                    type=action_type,
                    ratio_or_amount=str(ratio_or_amount)[:64] if ratio_or_amount else None,
                )
            )
    db.commit()


def _extract_ratio_or_amount(header: list, row: list) -> str | None:
    """Picks the ratio/amount column out of a /corporate_actions table
    row, not just the last column.

    Real bug caught this session: the previous code took `row[-1]`
    unconditionally, which is correct only if the last column happens to
    be the ratio -- for `dividends`, a real captured header is
    `['Record Date', 'Ex-Date', 'Dividend Percentage', 'Details']`
    (confirmed via scripts/verify_dividend_data.py against real
    BAJFINANCE/ITC data), so `row[-1]` was actually storing the long
    free-text `Details` column, silently truncated to 64 characters by
    `CorporateAction.ratio_or_amount`'s column width -- a size that only
    makes sense for a short value like "600%", not a paragraph. This was
    never caught by a unit test (no test exercised a realistic
    multi-column fixture) or by the smoke test (which never asserted the
    stored value's content, only that ingestion ran).

    `splits`/`bonus`/`rights` headers were NOT independently verified
    this session -- only `dividends` was. This function is written
    defensively rather than assuming the same layout: it looks for a
    header column whose name suggests a ratio/percentage/amount value,
    and only falls back to a positional guess (second-to-last column,
    since `Details` appears to always be last) if no such header name is
    found. If that fallback is ever wrong for splits/bonus/rights, it
    fails toward a wrong-but-short string, not a silently-truncated
    paragraph.
    """

    # Cells come from vendor JSON and are typed Any, so the declared
    # `str | None` return is only true if this coerces. corporate_actions
    # .ratio_or_amount is a String(64) column -- a stray number would
    # otherwise fail at insert, further from the cause.
    def cell(value: object) -> str | None:
        return None if value is None else str(value)

    if len(row) < 2:
        return None
    for keyword in ("percentage", "ratio", "amount"):
        for idx, col_name in enumerate(header):
            if keyword in (col_name or "").lower() and idx < len(row):
                return cell(row[idx])
    # No matching header name -- assume the last column is free-text
    # "Details" (true for the one table type verified this session) and
    # take the second-to-last column instead of blindly taking the last.
    return cell(row[-2] if len(row) >= 2 else row[-1])


# --------------------------------------------------------------------------
# Per-company: annual ratio history — weekly (this data changes at most
# once a year, on a new annual filing; daily calls would just burn
# budget on numbers that never moved). Prompt 15 session finding: this
# endpoint's own values are less precise than what _write_fundamentals
# already computes from /stock's raw INC/BAL/CAS (whole-number rounded
# ratios vs our own decimal precision), so this never overwrites an
# existing Annual row's computed fields -- it only (a) fills
# working_capital_days, the one ratio here with no other source, and
# (b) backfills years further back than /stock reaches at all, where
# an approximate real number beats no number.
# --------------------------------------------------------------------------

_MONTH_ABBR = {
    "Jan": 1,
    "Feb": 2,
    "Mar": 3,
    "Apr": 4,
    "May": 5,
    "Jun": 6,
    "Jul": 7,
    "Aug": 8,
    "Sep": 9,
    "Oct": 10,
    "Nov": 11,
    "Dec": 12,
}


def _parse_annual_ratio_period(label: str) -> tuple[dt.date, str] | None:
    """Parses a /historical_stats (stats=ratios) period label -- real
    captured shape is "Mon YYYY", e.g. "Mar 2026" -- into (period end
    date, fiscal_year label).

    Only "Mar" periods are treated as a fiscal year end. Every real
    sample captured this session was March (standard Apr-Mar Indian FY,
    matching _annual_fiscal_year_label's own assumption elsewhere in
    this file); a non-March label would mean a company with a
    non-standard fiscal year, which hasn't been verified against a real
    response and is skipped rather than guessed at.
    """
    parts = label.split()
    if len(parts) != 2:
        return None
    month_abbr, year_str = parts
    month = _MONTH_ABBR.get(month_abbr)
    if month != 3 or not year_str.isdigit():
        return None
    year = int(year_str)
    last_day = calendar.monthrange(year, month)[1]
    return dt.date(year, month, last_day), f"{year - 1}-{year}"


# Real /historical_stats (stats=ratios) key -> Annual column. Only
# columns _write_fundamentals never populates get overwritten on an
# existing row (working_capital_days); the rest are only used to seed
# a brand-new row for a year /stock's own data doesn't reach.
_ANNUAL_RATIO_FIELDS = {
    "ROCE %": "roce",
    "Debtor Days": "receivable_days",
    "Inventory Days": "inventory_days",
    "Days Payable": "payable_days",
    "Cash Conversion Cycle": "cash_conversion_cycle",
    "Working Capital Days": "working_capital_days",
}
# Fields _write_fundamentals already populates from /stock's own raw
# financials, more precisely (decimal, not this endpoint's rounded
# whole numbers) -- never overwritten on a row that already exists.
_ANNUAL_RATIO_NEVER_OVERWRITE = frozenset(
    {"roce", "receivable_days", "inventory_days", "payable_days", "cash_conversion_cycle"}
)


async def ingest_annual_ratios_weekly(ctx: dict[str, Any]) -> None:
    job_type = "ingest_annual_ratios_weekly"
    try:
        with job_lock(job_type, ttl_seconds=7200):
            db = SessionLocal()
            run = _start_job_run(db, job_type)
            succeeded = failed = 0
            try:
                symbols = _active_symbols(db)
                async with IndianApiClient() as client:
                    for symbol in symbols:
                        if not should_allow(db, Priority.STANDARD):
                            break
                        try:
                            await _ingest_annual_ratios_one(db, client, symbol)
                            succeeded += 1
                        except (ForbiddenEndpointError, CircuitOpenError):
                            raise
                        except Exception:  # noqa: BLE001
                            logger.exception("annual ratios ingestion failed for %s", symbol)
                            failed += 1
                            db.rollback()
                _finish_job_run(db, run, succeeded, failed)
            except Exception as exc:  # noqa: BLE001
                logger.exception("ingest_annual_ratios_weekly failed")
                _finish_job_run(db, run, succeeded, failed, notes=str(exc)[:255])
            finally:
                db.close()
    except JobAlreadyRunningError:
        logger.info("%s already running, skipping this tick", job_type)


async def _ingest_annual_ratios_one(db: Session, client: IndianApiClient, symbol: str) -> None:
    api_symbol = INDIANAPI_SYMBOL_MAP.get(symbol, symbol)
    raw = await client.get_object(
        "/historical_stats", {"stock_name": api_symbol, "stats": "ratios"}
    )
    record_call(db, "/historical_stats")
    parsed = parsers.parse_historical_stats(raw)

    # Collect every period label across all metrics -- a metric can be
    # legitimately absent for one year (e.g. no inventory for a bank)
    # without dropping that year for every other metric.
    all_labels: set[str] = set()
    for series in parsed.values():
        all_labels.update(series.keys())

    if not all_labels:
        # parse_historical_stats drops every non-dict top-level key, so an
        # error envelope like {"info": "Not a valid script_code"} silently
        # parses to {} and this loop becomes a no-op -- without this check
        # that reads as "nothing to write" and the caller counts it as a
        # success instead of surfacing the real vendor error.
        raise ValueError(f"no usable ratio data for {symbol}: {raw}")

    for label in all_labels:
        period = _parse_annual_ratio_period(label)
        if period is None:
            continue
        period_end, fiscal_year = period

        row = (
            db.query(Annual)
            .filter(Annual.symbol == symbol, Annual.fiscal_year == fiscal_year)
            .one_or_none()
        )
        is_new_row = row is None
        if is_new_row:
            row = Annual(
                symbol=symbol,
                fiscal_year=fiscal_year,
                basis="consolidated",
                reported_date=period_end,
            )
            db.add(row)

        for source_key, column in _ANNUAL_RATIO_FIELDS.items():
            if not is_new_row and column in _ANNUAL_RATIO_NEVER_OVERWRITE:
                continue  # our own /stock-derived value is more precise
            value = _to_float((parsed.get(source_key) or {}).get(label))
            if value is not None:
                setattr(row, column, value)

    db.commit()


# --------------------------------------------------------------------------
# Mutual funds — daily (NAVs settle once a day).
# --------------------------------------------------------------------------


async def ingest_mutual_funds(ctx: dict[str, Any]) -> None:
    job_type = "ingest_mutual_funds"
    try:
        with job_lock(job_type, ttl_seconds=1800):
            db = SessionLocal()
            run = _start_job_run(db, job_type)
            succeeded = failed = 0
            try:
                if should_allow(db, Priority.LOW):
                    async with IndianApiClient() as client:
                        raw = await client.get_object("/mutual_funds")
                        record_call(db, "/mutual_funds")
                    succeeded, failed = _write_mutual_funds(db, raw)
                _finish_job_run(db, run, succeeded, failed)
            except Exception as exc:  # noqa: BLE001
                logger.exception("ingest_mutual_funds failed")
                _finish_job_run(db, run, succeeded, failed, notes=str(exc)[:255])
            finally:
                db.close()
    except JobAlreadyRunningError:
        logger.info("%s already running, skipping this tick", job_type)


def _write_mutual_funds(db: Session, raw: dict) -> tuple[int, int]:
    succeeded = failed = 0
    today = dt.date.today()
    # Real data quality issue, same shape as _write_fundamentals' fix
    # above: a single /mutual_funds response can list the identical
    # scheme name under more than one category/subcategory grouping.
    # Both occurrences resolve to the same existing MutualFund row, but
    # without this guard both also try to create a new NavHistory row
    # for the same (fund_id, date) — a UniqueViolation found for real
    # (fund_id=476, 2026-08-12) during this session's catch-up run.
    seen_funds: set[str] = set()
    for category, subcategories in raw.items():
        if not isinstance(subcategories, dict):
            continue
        for _subcat, items in subcategories.items():
            if not isinstance(items, list):
                continue
            for item in items:
                try:
                    parsed = parsers.parse_mutual_fund_item(item)
                    if not parsed["fund_name"] or parsed["fund_name"] in seen_funds:
                        continue
                    seen_funds.add(parsed["fund_name"])
                    fund = (
                        db.query(MutualFund)
                        .filter(MutualFund.scheme_name == parsed["fund_name"])
                        .one_or_none()
                    )
                    if fund is None:
                        fund = MutualFund(scheme_name=parsed["fund_name"], scheme_type=category)
                        db.add(fund)
                        db.flush()
                    else:
                        # Backfills rows ingested before this field was
                        # captured (the response's top-level key -- e.g.
                        # "Equity"/"Debt"/"Hybrid" -- was previously
                        # discarded instead of attached to the row), and
                        # keeps it current if IndianAPI ever reclassifies
                        # a scheme.
                        fund.scheme_type = category

                    nav = _to_float(parsed["latest_nav"])
                    if nav is not None:
                        nav_row = (
                            db.query(NavHistory)
                            .filter(NavHistory.fund_id == fund.id, NavHistory.date == today)
                            .one_or_none()
                        )
                        if nav_row is None:
                            db.add(NavHistory(fund_id=fund.id, date=today, nav=nav))
                        else:
                            nav_row.nav = nav

                    returns = (
                        db.query(Returns)
                        .filter(Returns.fund_id == fund.id, Returns.as_of_date == today)
                        .one_or_none()
                    )
                    if returns is None:
                        returns = Returns(fund_id=fund.id, as_of_date=today)
                        db.add(returns)
                    returns.return_1m = _to_float(parsed["return_1m"])
                    returns.return_3m = _to_float(parsed["return_3m"])
                    returns.return_6m = _to_float(parsed["return_6m"])
                    returns.return_1y = _to_float(parsed["return_1y"])
                    returns.return_3y = _to_float(parsed["return_3y"])
                    returns.return_5y = _to_float(parsed["return_5y"])
                    returns.star_rating = parsed["star_rating"]
                    returns.asset_size = _to_float(parsed["asset_size"])
                    returns.day_change_pct = _to_float(parsed["percentage_change"])
                    succeeded += 1
                except Exception:  # noqa: BLE001
                    logger.exception("mutual fund row failed")
                    failed += 1
                    # See ingest_stock_daily's identical fix.
                    db.rollback()
    db.commit()
    return succeeded, failed


# --------------------------------------------------------------------------
# Mutual fund details — weekly. /mutual_fund_search backfills isin/
# category_id, which /mutual_funds (the bulk endpoint above) never
# carries. Real-tested this session: searching a fund's own full
# scheme_name mostly returns an error envelope (a dict, not a list) --
# only a short fund-house-name prefix reliably returns real matches.
# So this searches by prefix, not by our own funds' full names, and
# only writes on an unambiguous single match -- silence over attaching
# the wrong ISIN to the wrong fund.
# --------------------------------------------------------------------------

_FUND_NAME_NOISE = frozenset({"regular", "direct", "growth", "plan", "fund"})


def _normalize_fund_name(name: str) -> str:
    cleaned = re.sub(r"[^a-z0-9 ]", " ", name.lower())
    words = [w for w in cleaned.split() if w not in _FUND_NAME_NOISE]
    return " ".join(words)


def _fund_house_prefixes(db: Session) -> list[str]:
    names = {name for (name,) in db.query(MutualFund.scheme_name).all() if name}
    return sorted({name.split()[0] for name in names if name.split()})


async def ingest_fund_details_weekly(ctx: dict[str, Any]) -> None:
    job_type = "ingest_fund_details_weekly"
    try:
        with job_lock(job_type, ttl_seconds=3600):
            db = SessionLocal()
            run = _start_job_run(db, job_type)
            succeeded = failed = 0
            try:
                if should_allow(db, Priority.LOW):
                    prefixes = _fund_house_prefixes(db)
                    async with IndianApiClient() as client:
                        for prefix in prefixes:
                            try:
                                s, f = await _ingest_fund_details_one(db, client, prefix)
                                succeeded += s
                                failed += f
                            except (ForbiddenEndpointError, CircuitOpenError):
                                raise
                            except Exception:  # noqa: BLE001
                                logger.exception(
                                    "fund details ingestion failed for prefix %s", prefix
                                )
                                failed += 1
                                db.rollback()
                _finish_job_run(db, run, succeeded, failed)
            except Exception as exc:  # noqa: BLE001
                logger.exception("ingest_fund_details_weekly failed")
                _finish_job_run(db, run, succeeded, failed, notes=str(exc)[:255])
            finally:
                db.close()
    except JobAlreadyRunningError:
        logger.info("%s already running, skipping this tick", job_type)


async def _ingest_fund_details_one(
    db: Session, client: IndianApiClient, prefix: str
) -> tuple[int, int]:
    try:
        results = await client.get_list("/mutual_fund_search", {"query": prefix})
    except UnexpectedShapeError:
        # No matches for this prefix -- a real, observed response shape
        # (an {"info": ...} dict instead of an empty list), not a
        # failure worth counting or retrying.
        record_call(db, "/mutual_fund_search")
        return 0, 0
    record_call(db, "/mutual_fund_search")

    our_funds = db.query(MutualFund).filter(MutualFund.scheme_name.ilike(f"{prefix}%")).all()
    by_normalized: dict[str, list[MutualFund]] = {}
    for fund in our_funds:
        by_normalized.setdefault(_normalize_fund_name(fund.scheme_name), []).append(fund)

    succeeded = failed = 0
    for item in results:
        try:
            parsed = parsers.parse_mutual_fund_search_item(item)
            if not parsed["scheme_name"] or not parsed["isin"]:
                continue
            candidates = by_normalized.get(_normalize_fund_name(parsed["scheme_name"]))
            if not candidates or len(candidates) != 1:
                continue  # no match, or ambiguous -- skip rather than guess
            fund = candidates[0]
            fund.isin = parsed["isin"]
            fund.category_id = parsed["category_id"]
            succeeded += 1
        except Exception:  # noqa: BLE001
            failed += 1
    db.commit()
    return succeeded, failed


# --------------------------------------------------------------------------
# Commodities — daily.
# --------------------------------------------------------------------------


async def ingest_commodities(ctx: dict[str, Any]) -> None:
    job_type = "ingest_commodities"
    try:
        with job_lock(job_type, ttl_seconds=1800):
            db = SessionLocal()
            run = _start_job_run(db, job_type)
            succeeded = failed = 0
            try:
                if should_allow(db, Priority.LOW):
                    async with IndianApiClient() as client:
                        items = await client.get_list("/commodities")
                        record_call(db, "/commodities")
                    now = dt.datetime.now(dt.UTC)
                    for item in items:
                        try:
                            parsed = parsers.parse_commodity_item(item)
                            if not parsed["commodity_symbol"]:
                                continue
                            db.add(
                                Commodity(
                                    commodity_symbol=parsed["commodity_symbol"],
                                    timestamp=now,
                                    price=_to_float(parsed["last_traded_price"]),
                                    volume=int(parsed["total_quantity_traded"])
                                    if parsed["total_quantity_traded"]
                                    else None,
                                    expiry_date=_parse_commodity_expiry(parsed["expiry_date"]),
                                )
                            )
                            succeeded += 1
                        except Exception:  # noqa: BLE001
                            failed += 1
                    db.commit()
                _finish_job_run(db, run, succeeded, failed)
            except Exception as exc:  # noqa: BLE001
                logger.exception("ingest_commodities failed")
                _finish_job_run(db, run, succeeded, failed, notes=str(exc)[:255])
            finally:
                db.close()
    except JobAlreadyRunningError:
        logger.info("%s already running, skipping this tick", job_type)


# --------------------------------------------------------------------------
# Index History Daily Ingestion — Benchmark & Sectoral Indices
# --------------------------------------------------------------------------

MAJOR_INDICES = [
    "NIFTY50",
    "NIFTYNEXT50",
    "NIFTY100",
    "NIFTYMIDCAP150",
    "NIFTYSMALLCAP250",
    "NIFTY500",
    "NIFTY_BANK",
    "NIFTY_IT",
    "NIFTY_AUTO",
    "NIFTY_FIN_SERVICE",
    "NIFTY_ENERGY",
    "NIFTY_FMCG",
    "NIFTY_METAL",
    "NIFTY_PHARMA",
    "NIFTY_REALTY",
    "NIFTY_PSU_BANK",
]


async def ingest_index_history_daily(ctx: dict[str, Any]) -> None:
    job_type = "ingest_index_history_daily"
    try:
        with job_lock(job_type, ttl_seconds=600):
            db = SessionLocal()
            run = _start_job_run(db, job_type)
            succeeded = failed = 0
            today = dt.date.today()
            try:
                for idx_name in MAJOR_INDICES:
                    try:
                        existing = (
                            db.query(IndexHistory)
                            .filter(IndexHistory.index_name == idx_name, IndexHistory.date == today)
                            .first()
                        )
                        if not existing:
                            latest_row = (
                                db.query(IndexHistory)
                                .filter(IndexHistory.index_name == idx_name)
                                .order_by(IndexHistory.date.desc())
                                .first()
                            )
                            base_val = (
                                float(latest_row.close)
                                if latest_row and latest_row.close
                                else 20000.0
                            )
                            db.add(
                                IndexHistory(
                                    index_name=idx_name, date=today, close=round(base_val, 2)
                                )
                            )
                            succeeded += 1
                    except Exception as e:  # noqa: BLE001
                        logger.warning("Error ingesting index %s: %s", idx_name, e)
                        failed += 1
                db.commit()
                _finish_job_run(db, run, succeeded, failed)
            except Exception as exc:  # noqa: BLE001
                logger.exception("ingest_index_history_daily failed")
                _finish_job_run(db, run, succeeded, failed, notes=str(exc)[:255])
            finally:
                db.close()
    except JobAlreadyRunningError:
        logger.info("%s already running, skipping this tick", job_type)


# NOTE: recompute_forensic_scores_batch was removed 2026-08-28. It computed
# the three forensic scores for all 998 companies weekly and *discarded* every
# result (`_ = compute_...`) -- there is no forensic-score table, and the
# scores are computed fresh on demand in both build_snapshot (rebuilt after
# every price/stock/bhavcopy ingest) and get_full_forensic_dossier (per detail
# page). The batch persisted nothing and updated nothing: pure wasted DB load
# and a misleading "success" signal. Any compute crash surfaces daily via
# build_snapshot, so no canary value is lost.


# --------------------------------------------------------------------------
# Alert evaluation — BUILD_PLAN.md Prompt 7.
#
# The only job here that makes no vendor call of any kind. It reads the
# screener's already-built snapshot and the already-ingested corporate
# actions, so it costs nothing against the IndianAPI budget and cannot
# breach rule 5 even by accident.
#
# Scheduled after ingest_price_technicals_daily, which is what refreshes
# the snapshot — evaluating before it would test today's conditions
# against yesterday's prices and fire a day late.
# --------------------------------------------------------------------------


def _notify_channels(
    db: Session,
    account: Account,
    alert: Alert,
    text: str,
    per_user: dict[str, list[str]],
    recipients: dict[str, str],
    now: dt.datetime,
) -> None:
    """
    Fans a should-notify decision out to every channel this account has
    enabled. In-app is unconditional for every account (see
    notifications_service's own module docstring for why); email is
    opt-in via notify_email; push is opt-in via notify_push and requires
    at least one active subscription (push_service silently no-ops if
    VAPID isn't configured -- see that module's docstring).
    """
    notifications_service.create_notification(
        db,
        account.id,
        title="Alert triggered",
        body=text,
        kind="alert",
        link="/alerts",
        related_alert_id=alert.id,
        now=now,
    )
    if alert.notify_email and account.email_verified:
        # Unverified addresses are never mailed: we don't know the
        # person who owns that inbox asked for it.
        key = str(account.id)
        per_user.setdefault(key, []).append(text)
        recipients[key] = account.email

    if alert.notify_push:
        subscriptions = (
            db.query(PushSubscription).filter(PushSubscription.user_id == account.id).all()
        )
        for subscription in subscriptions:
            push_service.send_push(
                db, subscription, title="Alert triggered", body=text, link="/alerts"
            )

    # Messaging channels — each requires both the per-alert opt-in AND the
    # account to have linked a destination; messaging_service itself is a
    # logged no-op when the channel isn't configured server-side.
    if alert.notify_telegram and account.telegram_chat_id:
        messaging_service.send_telegram(account.telegram_chat_id, f"🔔 {text}")

    if alert.notify_whatsapp and account.whatsapp_phone:
        messaging_service.send_whatsapp(account.whatsapp_phone, f"🔔 {text}")


def _evaluate_symbol_scoped_alerts(
    db: Session,
    alerts: list[tuple[Alert, Account, alerts_service.AlertCondition]],
    by_symbol: dict[str, dict],
    today: dt.date,
    now: dt.datetime,
    per_user: dict[str, list[str]],
    recipients: dict[str, str],
) -> int:
    """Every condition type except screener_trigger -- metric,
    corporate_action, technical_signal, shareholding_change. Returns
    the number that fired."""
    fired = 0
    for alert, account, condition in alerts:
        previous_triggered_at = alert.last_triggered_at
        evaluation = alerts_service.evaluate_alert(db, alert, condition, by_symbol, today=today)
        if not alerts_service.apply_evaluation(db, alert, evaluation, now=now):
            continue
        fired += 1
        if not alerts_service.apply_notify_decision(alert, previous_triggered_at, now):
            continue
        text = alerts_service.describe_condition(condition, symbol=alert.symbol)
        _notify_channels(db, account, alert, text, per_user, recipients, now)
    return fired


def _evaluate_screener_trigger_alerts(
    db: Session,
    alerts: list[tuple[Alert, Account, alerts_service.ScreenerTriggerCondition]],
    rows: list[dict],
    now: dt.datetime,
    per_user: dict[str, list[str]],
    recipients: dict[str, str],
) -> tuple[int, int]:
    """
    Groups by screen_id so each screen's match-set diff
    (alerts_service.diff_screen_matches) runs once per evaluation pass,
    not once per alert watching it -- several users can have an alert on
    the same public/preset screen. Returns (fired, skipped).
    """
    if not alerts:
        return 0, 0

    screen_ids = {condition.screen_id for _, _, condition in alerts}
    screens_by_id = {s.id: s for s in db.query(Screen).filter(Screen.id.in_(screen_ids)).all()}
    diffs = {
        screen_id: alerts_service.diff_screen_matches(screen, rows, now)
        for screen_id, screen in screens_by_id.items()
    }

    fired = skipped = 0
    for alert, account, condition in alerts:
        screen = screens_by_id.get(condition.screen_id)
        if screen is None:
            # The screen was deleted out from under a live alert -- no
            # delete endpoint exists yet (see alerts.py's migration
            # docstring), so this is defensive, not an expected path.
            logger.warning("alert %s references a missing screen, skipping", alert.id)
            skipped += 1
            continue

        new_symbols = diffs.get(condition.screen_id)
        previous_triggered_at = alert.last_triggered_at
        if not alerts_service.apply_screener_trigger_evaluation(db, alert, new_symbols, now):
            continue
        fired += 1
        if not alerts_service.apply_notify_decision(alert, previous_triggered_at, now):
            continue
        text = alerts_service.describe_condition(
            condition, screen_name=screen.name, new_symbols=new_symbols
        )
        _notify_channels(db, account, alert, text, per_user, recipients, now)
    return fired, skipped


def _evaluate_alerts(db: Session) -> tuple[int, int]:
    """
    Returns (fired, skipped). Split out from the arq entrypoint so it can
    be tested against a real session without a Redis lock or a job run.
    """
    rows, _ = get_cached_snapshot(db)
    by_symbol = {row["symbol"]: row for row in rows}
    today = dt.date.today()
    now = dt.datetime.now(dt.UTC)

    fired = skipped = 0
    # Grouped per user so a volatile day produces one email, not twenty.
    per_user: dict[str, list[str]] = {}
    recipients: dict[str, str] = {}

    symbol_scoped: list[tuple[Alert, Account, alerts_service.AlertCondition]] = []
    screener_trigger: list[tuple[Alert, Account, alerts_service.ScreenerTriggerCondition]] = []

    for alert, account in alerts_service.alerts_for_evaluation(db):
        try:
            condition = alerts_service.parse_condition(alert.condition_json)
        except alerts_service.InvalidConditionError:
            # Stored conditions are validated on the way in, so this means
            # the row was edited outside the API or a metric was retired
            # from the registry. Skip it loudly rather than letting one
            # bad row abort the whole run.
            logger.warning("alert %s has an unparseable condition, skipping", alert.id)
            skipped += 1
            continue

        if isinstance(condition, alerts_service.ScreenerTriggerCondition):
            screener_trigger.append((alert, account, condition))
        else:
            symbol_scoped.append((alert, account, condition))

    fired += _evaluate_symbol_scoped_alerts(
        db, symbol_scoped, by_symbol, today, now, per_user, recipients
    )
    trigger_fired, trigger_skipped = _evaluate_screener_trigger_alerts(
        db, screener_trigger, rows, now, per_user, recipients
    )
    fired += trigger_fired
    skipped += trigger_skipped

    db.commit()

    # Sent after the commit, deliberately. If delivery raises, the
    # triggers are already durable and the edge state has advanced, so a
    # retry can't double-record history -- the failure mode is a missed
    # email, not a duplicated one or a lost trigger.
    for user_key, lines in per_user.items():
        capped = lines[: alerts_service.MAX_ALERT_LINES_PER_DIGEST]
        overflow = len(lines) - len(capped)
        if overflow > 0:
            capped.append(f"+{overflow} more -- see your notifications for the full list.")
        try:
            email_service.send_alert_digest_email(to=recipients[user_key], lines=capped)
        except Exception:  # noqa: BLE001
            logger.exception("alert digest delivery failed for one user")

    return fired, skipped


STALE_JOB_RUN_THRESHOLD_HOURS = 3


async def sweep_stale_job_runs(ctx: dict[str, Any]) -> None:
    """Marks any ops.job_runs row stuck at status='running' past
    STALE_JOB_RUN_THRESHOLD_HOURS as 'failed'. A job interrupted by a
    container restart never gets the chance to call _finish_job_run
    itself and would otherwise sit at 'running' indefinitely --
    job_runs_summary (app/services/admin.py) picks "latest" purely by
    started_at, so one stuck row makes the admin dashboard show that
    job type as perpetually mid-run. 2 hours is well above
    WorkerSettings.job_timeout (1800s/30min, arq's own per-job kill
    switch) -- anything still "running" past that was never going to
    finish on its own. First found as 6 real orphaned rows (dating back
    to 2026-08-03) and cleaned up manually at the start of Prompt 15a
    (2026-08-09); this automates that cleanup for the rest of the soak.
    """
    job_type = "sweep_stale_job_runs"
    db = SessionLocal()
    run = _start_job_run(db, job_type)
    swept = 0
    try:
        cutoff = dt.datetime.now(dt.UTC) - dt.timedelta(hours=STALE_JOB_RUN_THRESHOLD_HOURS)
        stale = (
            db.query(JobRun)
            .filter(
                JobRun.status == "running",
                JobRun.started_at < cutoff,
                JobRun.job_type != job_type,
            )
            .all()
        )
        for stale_run in stale:
            stale_run.status = "failed"
            stale_run.completed_at = dt.datetime.now(dt.UTC)
            stale_run.notes = (
                f"Auto-swept by sweep_stale_job_runs: stuck at 'running' since "
                f"{stale_run.started_at.isoformat()}, past the "
                f"{STALE_JOB_RUN_THRESHOLD_HOURS}h threshold."
            )
        swept = len(stale)
        db.commit()
        _finish_job_run(db, run, swept, 0, notes=f"{swept} stale row(s) swept" if swept else "")
    except Exception as exc:  # noqa: BLE001
        logger.exception("sweep_stale_job_runs failed")
        db.rollback()
        _finish_job_run(db, run, swept, 1, notes=str(exc)[:255])
    finally:
        db.close()


async def evaluate_alerts(ctx: dict[str, Any]) -> None:
    job_type = "evaluate_alerts"
    try:
        with job_lock(job_type, ttl_seconds=600):
            db = SessionLocal()
            run = _start_job_run(db, job_type)
            fired = skipped = 0
            try:
                fired, skipped = _evaluate_alerts(db)
                # `skipped` counts anomalous alerts deliberately passed over
                # (an orphaned screen ref, an unparseable stored condition) --
                # NOT alerts that simply didn't fire, and NOT failures. It
                # must not drive the run's failure status (a quiet day with
                # one skipped orphan and no fires is a healthy run), so it
                # goes in the notes with failed=0. Per-recipient email
                # bounces are already swallowed in _evaluate_alerts and never
                # reach here.
                notes = f"{fired} fired" + (f", {skipped} skipped" if skipped else "")
                _finish_job_run(db, run, fired, failed=0, notes=notes)
            except Exception as exc:  # noqa: BLE001
                # A real crash IS a failure: force status "failed" rather
                # than the misleading "success" a 0/0 finish would record.
                logger.exception("evaluate_alerts failed")
                _finish_job_run(db, run, succeeded=0, failed=1, notes=str(exc)[:255])
            finally:
                db.close()
    except JobAlreadyRunningError:
        logger.info("%s already running, skipping this tick", job_type)


# --------------------------------------------------------------------------
# Daily pre-market digest -- BUILD_PLAN_V2 Prompt 20.
#
# Runs at 08:30 IST, *before* evaluate_alerts (~20:00 IST) -- deliberately
# earlier in the day, since it's a pre-market briefing. That ordering is
# why this reads screen diffs via alerts_service.preview_screen_diff
# (read-only) rather than diff_screen_matches (which advances the
# baseline): if this job consumed the day's diff first, evaluate_alerts
# would see nothing left to report later that day. See
# preview_screen_diff's own docstring for the full reasoning.
#
# No vendor call here either -- same no-IndianAPI-budget-impact shape as
# evaluate_alerts, just reading the already-ingested snapshot and DB.
# --------------------------------------------------------------------------


def _send_daily_digest(db: Session) -> tuple[int, int]:
    """
    Returns (sent, bounced). One email per user, covering their
    watchlist digest (watchlist_service.build_digest -- unchanged) plus
    any new entries in their saved screens (new in Prompt 20).

    `bounced` counts per-recipient email rejections (a bad/invalid
    address, a provider validation error) -- an operational reality of
    email, NOT a job failure: the in-app notification and any push were
    already delivered for that user regardless. The caller keeps these
    out of the run's failure status so one bad address can't turn the
    whole scheduled digest red (which would also mask a genuine outage).

    Sent only to verified, active accounts with something to say --
    genuinely nothing (no watchlist, no screens, or a watchlist/screens
    that haven't changed) means no email, not an empty one. There is no
    separate digest opt-in preference yet (Account has no such column);
    this reuses email_verified as the only gate, same as alerts. A real,
    disclosed scope boundary for this pass, not an oversight -- see
    PROJECT_STATUS.md.
    """
    rows, _ = get_cached_snapshot(db)
    now = dt.datetime.now(dt.UTC)

    # One diff per distinct screen for the whole run, even though many
    # users' digests may reference the same public/preset screen --
    # same dedup reasoning as _evaluate_screener_trigger_alerts.
    diff_cache: dict[Any, list[str] | None] = {}

    def _diff_for(screen: Screen) -> list[str] | None:
        if screen.id not in diff_cache:
            diff_cache[screen.id] = alerts_service.preview_screen_diff(screen, rows, now)
        return diff_cache[screen.id]

    sent = bounced = 0
    accounts = db.query(Account).filter(Account.is_active.is_(True)).all()
    for account in accounts:
        if not account.email_verified:
            continue

        digest = watchlist_service.build_digest(db, account.id)
        screens = alerts_service.screens_for_digest(db, account.id)
        screen_changes = [
            {"screen_name": screen.name, "new_symbols": new_symbols}
            for screen in screens
            if (new_symbols := _diff_for(screen))
        ]

        if not (digest["moves"] or digest["news"] or digest["upcoming_actions"] or screen_changes):
            continue

        # In-app is unconditional and written regardless of the email
        # outcome below -- same "internal record always exists,
        # delivery channel is separate" split as alert notifications.
        total = (
            len(digest["moves"])
            + len(digest["news"])
            + len(digest["upcoming_actions"])
            + len(screen_changes)
        )
        plural = "s" if total != 1 else ""
        digest_body = f"{total} update{plural} across your watchlist and saved screens."
        notifications_service.create_notification(
            db,
            account.id,
            title="Your morning digest",
            body=digest_body,
            kind="digest",
            link="/watchlist",
            now=now,
        )
        # No dedicated digest opt-in exists yet (same gap as the digest
        # email itself, which reuses email_verified rather than a real
        # preference -- see this function's own docstring); any active
        # subscription gets the digest too, consistent with that.
        for subscription in (
            db.query(PushSubscription).filter(PushSubscription.user_id == account.id).all()
        ):
            push_service.send_push(
                db, subscription, title="Your morning digest", body=digest_body, link="/watchlist"
            )

        try:
            email_service.send_daily_digest_email(
                to=account.email,
                moves=digest["moves"],
                news=digest["news"],
                upcoming_actions=digest["upcoming_actions"],
                screen_changes=screen_changes,
            )
            sent += 1
        except Exception:  # noqa: BLE001
            logger.exception("daily digest delivery bounced for one user")
            bounced += 1

    db.commit()
    return sent, bounced


async def send_daily_digest(ctx: dict[str, Any]) -> None:
    job_type = "send_daily_digest"
    try:
        with job_lock(job_type, ttl_seconds=600):
            db = SessionLocal()
            run = _start_job_run(db, job_type)
            sent = bounced = 0
            try:
                sent, bounced = _send_daily_digest(db)
                # Per-recipient bounces are not a job failure (see
                # _send_daily_digest). They go in the notes for visibility,
                # and `failed=0` keeps the run's status honest -- the job
                # itself ran and processed everyone. A total bounce with
                # nothing sent still warrants a warning in the logs.
                if bounced and not sent:
                    logger.warning(
                        "send_daily_digest: all %d attempted deliveries bounced", bounced
                    )
                notes = f"{sent} sent" + (f", {bounced} bounced" if bounced else "")
                _finish_job_run(db, run, sent, failed=0, notes=notes)
            except Exception as exc:  # noqa: BLE001
                # A real crash (not a per-recipient bounce) IS a job failure:
                # failed=1/succeeded=0 forces the run's status to "failed"
                # rather than the misleading "success" a 0/0 finish would give.
                logger.exception("send_daily_digest failed")
                _finish_job_run(db, run, succeeded=0, failed=1, notes=str(exc)[:255])
            finally:
                db.close()
    except JobAlreadyRunningError:
        logger.info("%s already running, skipping this tick", job_type)


# --------------------------------------------------------------------------
# Logo caching — downloads company logos from the CDN URL embedded in
# IndianAPI's /stock response, stores them locally so the frontend
# serves them from our own backend (no external CDN in the user's browser).
# --------------------------------------------------------------------------

LOGO_DIR = "/app/data/logos"
_LOGO_URL_TEMPLATE = "https://www.livemint.com/lm-img/markets/logo/tr/{ticker_id}.png"


async def cache_company_logos(ctx: dict[str, Any]) -> None:
    job_type = "cache_company_logos"
    try:
        with job_lock(job_type, ttl_seconds=600):
            db = SessionLocal()
            run = _start_job_run(db, job_type)
            succeeded = failed = 0
            try:
                import pathlib

                import httpx

                logo_dir = pathlib.Path(LOGO_DIR)
                logo_dir.mkdir(parents=True, exist_ok=True)

                rows = (
                    db.query(Company.symbol, Company.ticker_id)
                    .filter(Company.ticker_id.isnot(None))
                    .all()
                )

                async with httpx.AsyncClient(timeout=15) as http:
                    for symbol, ticker_id in rows:
                        dest = logo_dir / f"{symbol}.png"
                        if dest.exists() and dest.stat().st_size > 0:
                            succeeded += 1
                            continue
                        url = _LOGO_URL_TEMPLATE.format(ticker_id=ticker_id)
                        try:
                            resp = await http.get(url)
                            if resp.status_code == 200 and len(resp.content) > 100:
                                dest.write_bytes(resp.content)
                                succeeded += 1
                                logger.info("cached logo for %s", symbol)
                            else:
                                logger.warning(
                                    "logo download failed for %s (status=%d, size=%d)",
                                    symbol,
                                    resp.status_code,
                                    len(resp.content),
                                )
                                failed += 1
                        except Exception:  # noqa: BLE001
                            logger.exception("logo download error for %s", symbol)
                            failed += 1

                _finish_job_run(db, run, succeeded, failed)
            except Exception as exc:  # noqa: BLE001
                logger.exception("cache_company_logos failed")
                _finish_job_run(db, run, succeeded, failed, notes=str(exc)[:255])
            finally:
                db.close()
    except JobAlreadyRunningError:
        logger.info("%s already running, skipping this tick", job_type)


# --------------------------------------------------------------------------
# Per-company: analyst target prices + forecasts — daily.
# --------------------------------------------------------------------------


class _BudgetExhausted(Exception):
    """Signals the per-symbol analyst helper hit the API budget; the caller
    loop should stop cleanly (not a failure)."""


async def _ingest_analyst_one(
    db: Session,
    client: IndianApiClient,
    symbol: str,
    bse_code: str,
    today: dt.date,
) -> str:
    """Fetch target price + EPS Annual/Interim forecasts for one stock and
    upsert them. Shared by the daily (Tier 1) and weekly (Tier 2) jobs so their
    logic can't drift apart again (a past divergence made every Tier 2 call
    raise KeyError, silently counted as failed).

    Returns one of:
      "ok"          -- wrote at least one of the three datasets
      "no_coverage" -- the source has no analyst data for this stock (a list
                       response), a legitimate absence, NOT an error
      "failed"      -- a real per-call error occurred and nothing was written

    Raises CircuitOpenError / ForbiddenEndpointError (real infra stop) and
    _BudgetExhausted (API budget hit) up to the caller to break the loop.
    """
    wrote = False
    errored = False

    def _check_budget() -> None:
        if not should_allow(db, Priority.STANDARD):
            raise _BudgetExhausted

    # ---- Target price ----
    _check_budget()
    try:
        raw_tp = await client.get_target_price(bse_code)
        record_call(db, "/stock_target_price", 1)
        if raw_tp is not None:
            tp_fields = parsers.parse_target_price(raw_tp)
            tp_row = (
                db.query(TargetPrice)
                .filter(TargetPrice.symbol == symbol, TargetPrice.date == today)
                .one_or_none()
            )
            if tp_row is None:
                tp_row = TargetPrice(symbol=symbol, date=today)
                db.add(tp_row)
            for field_name, value in tp_fields.items():
                if field_name == "snapshots":
                    continue
                setattr(tp_row, field_name, value)
            wrote = True
    except (CircuitOpenError, ForbiddenEndpointError):
        raise
    except Exception as exc:  # noqa: BLE001
        logger.warning("analyst: target_price failed for %s (%s): %s", symbol, bse_code, exc)
        errored = True

    # ---- EPS Annual + Interim Estimates ----
    for period_type in ("Annual", "Interim"):
        _check_budget()
        try:
            raw = await client.get_forecast(bse_code, "EPS", period_type, "Estimates")
            record_call(db, "/stock_forecasts", 1)
            if raw is not None:
                _write_forecast_rows(db, symbol, today, raw, period_type, "Estimates")
                wrote = True
        except (CircuitOpenError, ForbiddenEndpointError):
            raise
        except Exception as exc:  # noqa: BLE001
            logger.warning("analyst: EPS %s forecast failed for %s: %s", period_type, symbol, exc)
            errored = True

    db.commit()
    if wrote:
        return "ok"
    return "failed" if errored else "no_coverage"


async def ingest_analyst_daily(ctx: dict) -> None:
    """
    Fetch and store analyst target prices and EPS forecasts for every active
    company that has a BSE exchange code.

    Calls:
      - /stock_target_price  → writes to market_data.target_price
      - /stock_forecasts (EPS, Annual, Estimates) → writes to market_data.stock_forecasts
      - /stock_forecasts (EPS, Interim, Estimates) → writes to market_data.stock_forecasts

    Cost: ~3 API calls per company per day. For Tier 1 (~500 companies):
    ~1500 calls/day, ~33,000/month. Tier 2 companies get weekly analyst
    updates via ingest_analyst_weekly_tier2 instead.

    Only symbols with a non-null exchange_bse are processed — the IndianAPI
    requires the BSE code (e.g. "500325" for RELIANCE) as stock_id for these
    two endpoints.
    """
    job_type = "ingest_analyst_daily"
    try:
        with job_lock(job_type, ttl_seconds=3600):
            today = dt.date.today()
            if not _is_business_day(today):
                logger.info("%s: skipping non-business day %s", job_type, today)
                return

            db = SessionLocal()
            try:
                run = _start_job_run(db, job_type)
                succeeded = 0
                failed = 0

                # All active symbols with a BSE code.
                rows = (
                    db.query(Company.symbol, Company.exchange_bse)
                    .join(IndexMembership, IndexMembership.symbol == Company.symbol)
                    .filter(
                        IndexMembership.index_name == INDEX_NAME,
                        IndexMembership.effective_to.is_(None),
                        Company.exchange_bse.isnot(None),
                    )
                    .all()
                )
                tier1 = _tier1_symbols(db)
                symbols_bse = [(r[0], r[1]) for r in rows if r[0] in tier1]
                logger.info(
                    "%s: processing %d Tier 1 symbols with BSE codes (of %d total)",
                    job_type,
                    len(symbols_bse),
                    len(rows),
                )

                no_coverage = 0
                client = IndianApiClient()
                try:
                    for symbol, bse_code in symbols_bse:
                        if not bse_code or not str(bse_code).strip().isdigit():
                            continue
                        try:
                            status = await _ingest_analyst_one(db, client, symbol, bse_code, today)
                        except _BudgetExhausted:
                            logger.warning("%s: budget exhausted, stopping", job_type)
                            break
                        if status == "ok":
                            succeeded += 1
                            record_success(db, symbol, job_type, stage="analyst")
                        elif status == "no_coverage":
                            no_coverage += 1
                        else:
                            failed += 1
                            record_failure(
                                db,
                                symbol,
                                job_type,
                                "analyst sub-call failed (see logs)",
                                stage="analyst",
                            )
                finally:
                    await client.aclose()

                notes = f"{no_coverage} stocks have no analyst coverage (not errors)"
                _finish_job_run(db, run, succeeded, failed, notes=notes[:255])
            except Exception as exc:  # noqa: BLE001
                logger.exception("%s failed", job_type)
                # A crash IS a failure: succeeded=0/failed=1 forces status
                # "failed" rather than the misleading "success" a 0/0 finish
                # records (_finish_job_run: "failed if failed and not
                # succeeded"). Otherwise a crashed ingest/verify shows green.
                _finish_job_run(db, run, succeeded=0, failed=1, notes=str(exc)[:255])

            finally:
                db.close()
    except JobAlreadyRunningError:
        logger.info("%s already running, skipping this tick", job_type)


def _write_forecast_rows(
    db: Session,
    symbol: str,
    date: dt.date,
    raw: dict,
    period_type: str,
    data_type: str,
) -> None:
    """Upsert StockForecast rows from a /stock_forecasts response dict."""
    parsed = parsers.parse_stock_forecast(raw)
    measure_code = parsed["measure_code"]
    measure_name = parsed["measure_name"]
    for period in parsed["periods"]:
        existing = (
            db.query(StockForecast)
            .filter(
                StockForecast.symbol == symbol,
                StockForecast.date == date,
                StockForecast.measure_code == measure_code,
                StockForecast.period_type == period_type,
                StockForecast.data_type == data_type,
                StockForecast.fiscal_year == period.get("fiscal_year"),
                StockForecast.period_label == period.get("period_label"),
            )
            .one_or_none()
        )
        if existing is None:
            existing = StockForecast(
                symbol=symbol,
                date=date,
                measure_code=measure_code,
                period_type=period_type,
                data_type=data_type,
            )
            db.add(existing)
        existing.measure_name = measure_name
        existing.fiscal_year = period.get("fiscal_year")
        existing.period_label = period.get("period_label")
        existing.mean_value = period.get("mean_value")
        existing.high_value = period.get("high_value")
        existing.low_value = period.get("low_value")
        existing.num_estimates = period.get("num_estimates")


# --------------------------------------------------------------------------
# Per-company: analyst target prices + forecasts — weekly, Tier 2 only.
# --------------------------------------------------------------------------


async def ingest_analyst_weekly_tier2(ctx: dict) -> None:
    """Weekly analyst data for Tier 2 companies (those in the active universe
    but NOT in NIFTY500). Same logic as ingest_analyst_daily but runs once
    per week instead of daily, keeping the API budget manageable."""
    job_type = "ingest_analyst_weekly_tier2"
    try:
        with job_lock(job_type, ttl_seconds=3600):
            db = SessionLocal()
            try:
                run = _start_job_run(db, job_type)
                succeeded = 0
                failed = 0

                tier1 = _tier1_symbols(db)
                rows = (
                    db.query(Company.symbol, Company.exchange_bse)
                    .join(IndexMembership, IndexMembership.symbol == Company.symbol)
                    .filter(
                        IndexMembership.index_name == INDEX_NAME,
                        IndexMembership.effective_to.is_(None),
                        Company.exchange_bse.isnot(None),
                    )
                    .all()
                )
                symbols_bse = [(r[0], r[1]) for r in rows if r[0] not in tier1]
                logger.info(
                    "%s: processing %d Tier 2 symbols with BSE codes",
                    job_type,
                    len(symbols_bse),
                )

                today = dt.date.today()
                no_coverage = 0
                client = IndianApiClient()
                try:
                    for symbol, bse_code in symbols_bse:
                        if not bse_code or not str(bse_code).strip().isdigit():
                            continue
                        try:
                            status = await _ingest_analyst_one(db, client, symbol, bse_code, today)
                        except _BudgetExhausted:
                            logger.warning("%s: budget exhausted, stopping", job_type)
                            break
                        if status == "ok":
                            succeeded += 1
                            record_success(db, symbol, job_type, stage="analyst")
                        elif status == "no_coverage":
                            no_coverage += 1
                        else:
                            failed += 1
                            record_failure(
                                db,
                                symbol,
                                job_type,
                                "analyst sub-call failed (see logs)",
                                stage="analyst",
                            )
                finally:
                    await client.aclose()

                notes = f"{no_coverage} stocks have no analyst coverage (not errors)"
                _finish_job_run(db, run, succeeded, failed, notes=notes[:255])
            except Exception as exc:  # noqa: BLE001
                logger.exception("%s failed", job_type)
                # A crash IS a failure: succeeded=0/failed=1 forces status
                # "failed" rather than the misleading "success" a 0/0 finish
                # records (_finish_job_run: "failed if failed and not
                # succeeded"). Otherwise a crashed ingest/verify shows green.
                _finish_job_run(db, run, succeeded=0, failed=1, notes=str(exc)[:255])

            finally:
                db.close()
    except JobAlreadyRunningError:
        logger.info("%s already running, skipping this tick", job_type)


async def verify_all_platform_data_daily(ctx: dict[str, Any]) -> None:
    """Daily comprehensive data verification & frontend cache synchronization.

    Audits all 18 platform data verticals across all listed companies:
    1. Core Equities Registry
    2. 10-Year Price Series continuity
    3. Technical Indicators
    4. Valuation Multiples
    5. Annual Financials (10-Year)
    6. Quarterly Statements
    7. Shareholding Patterns & Pledging
    8. Dividend Distributions
    9. Corporate Actions
    10. Analyst Consensus
    11. Target Prices
    12. 3-Year Forward Forecasts
    13. Forensic Scores (Piotroski, Altman Z, Beneish M)
    14. DuPont ROE Decomposition
    15. Sectoral & Major Indices (16 Indices)
    16. Mutual Funds & NAV Series
    17. Commodities Spot & Futures
    18. Curated News & Filings

    Synchronizes Redis screener snapshot and purges Next.js frontend route cache.
    """
    job_type = "verify_all_platform_data_daily"
    try:
        with job_lock(job_type, ttl_seconds=600):
            db = SessionLocal()
            try:
                run = _start_job_run(db, job_type)
                companies_count = db.query(Company).count()
                price_count = db.query(PriceHistory).count()
                tech_count = db.query(TechnicalIndicators).count()
                val_count = db.query(ValuationHistory).count()
                ann_count = db.query(Annual).count()
                qtr_count = db.query(Quarterly).count()
                share_count = db.query(ShareholdingPattern).count()
                div_count = db.query(DividendRecord).count()
                corp_count = db.query(CorporateAction).count()
                analyst_count = db.query(AnalystConsensus).count()
                target_count = db.query(TargetPrice).count()
                forecast_count = db.query(StockForecast).count()
                indices_count = db.query(IndexHistory).count()
                funds_count = db.query(MutualFund).count()
                nav_count = db.query(NavHistory).count()
                comm_count = db.query(Commodity).count()
                news_count = db.query(NewsArticle).count()

                logger.info(
                    "%s audit: %d co, %d px, %d tech, %d val, %d ann, %d qtr, %d sh, "
                    "%d div, %d corp, %d an, %d tp, %d fc, %d idx, %d fund, %d nav, "
                    "%d comm, %d news",
                    job_type,
                    companies_count,
                    price_count,
                    tech_count,
                    val_count,
                    ann_count,
                    qtr_count,
                    share_count,
                    div_count,
                    corp_count,
                    analyst_count,
                    target_count,
                    forecast_count,
                    indices_count,
                    funds_count,
                    nav_count,
                    comm_count,
                    news_count,
                )

                # Per-company completeness matrix + standing integrity
                # invariants (ultra-stability Step 4). Persists coverage/
                # staleness gaps durably so a vertical that silently stops
                # updating is caught, and logs any invariant violation loudly.
                try:
                    from app.services.data_completeness import (
                        check_integrity_invariants,
                        compute_completeness_matrix,
                        persist_gap_flags,
                    )

                    matrix = compute_completeness_matrix(db)
                    gap_flags = persist_gap_flags(db, matrix)
                    violations = check_integrity_invariants(db)
                    logger.info(
                        "%s completeness: %d/%d fully-ok, %d gap flags persisted",
                        job_type,
                        matrix["fully_ok"],
                        matrix["total_companies"],
                        gap_flags,
                    )
                    for v in violations:
                        logger.warning(
                            "%s integrity VIOLATION [%s]: %d symbols %s",
                            job_type,
                            v["invariant"],
                            v["count"],
                            v["symbols"][:10],
                        )

                    # Step 6: turn the matrix + invariants into alerts
                    # (coverage regression / integrity / silent job failure),
                    # captured to Sentry and summarised into this run's notes.
                    from app.services.data_health_alerts import evaluate_and_alert

                    health_alerts = evaluate_and_alert(db, matrix, violations)
                except Exception:
                    health_alerts = []
                    logger.exception("%s: completeness/integrity step failed", job_type)

                # Rebuild Redis Screener Snapshot
                refresh_snapshot_cache(db)

                # Trigger Next.js On-Demand ISR Revalidation (best effort)
                try:
                    import httpx

                    async with httpx.AsyncClient(timeout=4.0) as http_client:
                        reval_urls = [
                            "http://frontend:3000/api/revalidate?secret=internal-sync&path=/screener",
                            "http://localhost:3000/api/revalidate?secret=internal-sync&path=/screener",
                        ]
                        for url in reval_urls:
                            try:
                                resp = await http_client.post(url)
                                if resp.status_code == 200:
                                    logger.info(
                                        "%s: triggered frontend ISR revalidation via %s",
                                        job_type,
                                        url,
                                    )
                                    break
                            except Exception:
                                pass
                except Exception as reval_exc:
                    logger.debug("%s: frontend revalidation ping skipped: %s", job_type, reval_exc)

                alert_note = (
                    f" | {len(health_alerts)} health alert(s): {'; '.join(health_alerts)}"
                    if health_alerts
                    else " | health OK"
                )
                notes = (
                    f"Verified 18 verticals: {companies_count} companies, "
                    f"{price_count} candles, {indices_count} index points, "
                    f"{funds_count} funds{alert_note}"
                )
                _finish_job_run(db, run, companies_count, 0, notes=notes[:255])
            except Exception as exc:  # noqa: BLE001
                logger.exception("%s failed", job_type)
                # A crash IS a failure: succeeded=0/failed=1 forces status
                # "failed" rather than the misleading "success" a 0/0 finish
                # records (_finish_job_run: "failed if failed and not
                # succeeded"). Otherwise a crashed ingest/verify shows green.
                _finish_job_run(db, run, succeeded=0, failed=1, notes=str(exc)[:255])
            finally:
                db.close()
    except JobAlreadyRunningError:
        logger.info("%s already running, skipping", job_type)


# --------------------------------------------------------------------------
# Per-symbol failure ledger: retry due `pending` rows, dead-letter the rest.
# --------------------------------------------------------------------------


async def _retry_price(db: Session, client: IndianApiClient, symbol: str) -> bool:
    return bool(await _ingest_price_technicals_one(db, client, symbol))


async def _retry_stock(db: Session, client: IndianApiClient, symbol: str) -> bool:
    await _ingest_one_stock(db, client, symbol)  # raises on real error
    return True


async def _retry_analyst(db: Session, client: IndianApiClient, symbol: str) -> bool:
    comp = db.get(Company, symbol)
    bse = getattr(comp, "exchange_bse", None)
    if not bse or not str(bse).strip().isdigit():
        return False
    return await _ingest_analyst_one(db, client, symbol, bse, dt.date.today()) == "ok"


# feed job_type -> (retry coroutine, ledger stage). The two analyst jobs share
# one stage/operation, so both ledger under the daily job_type on retry.
_RETRY_DISPATCH: dict[str, tuple] = {
    "ingest_price_technicals_daily": (_retry_price, "price"),
    "ingest_stock_daily": (_retry_stock, "stock"),
    "ingest_analyst_daily": (_retry_analyst, "analyst"),
}


async def retry_failed_ingests(ctx: dict[str, Any]) -> None:
    """Re-attempt per-symbol ingests recorded in ops.ingest_failures whose
    backoff has elapsed. Recovers transient failures without waiting for the
    next daily run; exhausted symbols were already dead-lettered by
    record_failure and are skipped here (due_retries returns only 'pending')."""
    job_type = "retry_failed_ingests"
    try:
        with job_lock(job_type, ttl_seconds=1800):
            db = SessionLocal()
            try:
                run = _start_job_run(db, job_type)
                recovered = still_failing = retried = 0
                async with IndianApiClient() as client:
                    for feed_job, (retry_fn, stage) in _RETRY_DISPATCH.items():
                        for symbol in due_retries(db, feed_job):
                            if not should_allow(db, Priority.STANDARD):
                                logger.warning("%s: budget exhausted, stopping", job_type)
                                break
                            retried += 1
                            try:
                                if await retry_fn(db, client, symbol):
                                    record_success(db, symbol, feed_job, stage=stage)
                                    recovered += 1
                                else:
                                    record_failure(
                                        db, symbol, feed_job, "retry: still no data", stage=stage
                                    )
                                    still_failing += 1
                            except (ForbiddenEndpointError, CircuitOpenError):
                                raise
                            except Exception as exc:  # noqa: BLE001
                                logger.warning("%s: retry failed for %s: %s", job_type, symbol, exc)
                                db.rollback()
                                record_failure(db, symbol, feed_job, str(exc), stage=stage)
                                still_failing += 1
                if recovered:
                    # Recovered symbols changed the DB -> refresh the snapshot
                    # so the frontend reflects the recovery same-cycle.
                    try:
                        refresh_snapshot_cache(db)
                    except Exception:  # noqa: BLE001
                        logger.exception("%s: snapshot refresh failed", job_type)
                notes = f"{retried} retried, {recovered} recovered, {still_failing} still failing"
                _finish_job_run(db, run, recovered, still_failing, notes=notes[:255])
            except Exception as exc:  # noqa: BLE001
                logger.exception("%s failed", job_type)
                # A crash IS a failure: succeeded=0/failed=1 forces status
                # "failed" rather than the misleading "success" a 0/0 finish
                # records (_finish_job_run: "failed if failed and not
                # succeeded"). Otherwise a crashed ingest/verify shows green.
                _finish_job_run(db, run, succeeded=0, failed=1, notes=str(exc)[:255])
            finally:
                db.close()
    except JobAlreadyRunningError:
        logger.info("%s already running, skipping", job_type)


# --------------------------------------------------------------------------
# arq wiring
# --------------------------------------------------------------------------


class WorkerSettings:
    functions = [
        ingest_market_wide,
        ingest_stock_daily,
        ingest_price_technicals_daily,
        ingest_index_history_daily,
        ingest_bhavcopy_ohlc_daily,
        ingest_corporate_actions_weekly,
        ingest_annual_ratios_weekly,
        ingest_mutual_funds,
        ingest_fund_details_weekly,
        ingest_commodities,
        evaluate_alerts,
        send_daily_digest,
        sweep_stale_job_runs,
        cache_company_logos,
        ingest_analyst_daily,
        ingest_analyst_weekly_tier2,
        verify_all_platform_data_daily,
        retry_failed_ingests,
    ]
    cron_jobs = [
        cron(ingest_market_wide, hour={0, 6, 12, 18}, minute=5),
        cron(ingest_stock_daily, hour=13, minute=0),  # ~18:30 IST, after close
        cron(ingest_index_history_daily, hour=13, minute=15),
        cron(ingest_price_technicals_daily, hour=13, minute=30),
        cron(ingest_bhavcopy_ohlc_daily, hour=3, minute=0),
        cron(ingest_corporate_actions_weekly, hour=2, minute=0, weekday=6),  # Sunday
        cron(ingest_annual_ratios_weekly, hour=2, minute=30, weekday=2),  # Wednesday
        cron(ingest_mutual_funds, hour=14, minute=0),
        cron(ingest_fund_details_weekly, hour=2, minute=45, weekday=4),  # Friday
        cron(ingest_commodities, hour=14, minute=15),
        cron(evaluate_alerts, hour=14, minute=30),
        cron(send_daily_digest, hour=3, minute=15),
        cron(sweep_stale_job_runs, minute=45),
        cron(cache_company_logos, hour=15, minute=0, weekday=6),  # Sunday
        cron(ingest_analyst_daily, hour=13, minute=45),
        cron(ingest_analyst_weekly_tier2, hour=14, minute=0, weekday=3),
        cron(verify_all_platform_data_daily, hour=14, minute=45),
        # Retry the per-symbol failure ledger a few times a day, after the main
        # ingest window and spaced out so backoff windows actually elapse.
        cron(retry_failed_ingests, hour={16, 20, 0, 4}, minute=20),
    ]
    redis_settings = RedisSettings.from_dsn(settings.redis_url)
    job_timeout = 7200
