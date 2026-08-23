"""Post-ingestion verification: check data coverage across all tables
and report gaps.

Runs after force_ingest.py (or any ingestion cycle) to answer:
  "Which symbols are missing data, and what specifically is missing?"

Writes gap findings to ops.data_quality_flags so the admin panel
surfaces them, and optionally retries failed symbols.

Usage:
  # Report only:
  docker compose exec backend python scripts/verify_ingestion.py

  # Report + retry gaps (one more attempt for symbols missing price data):
  docker compose exec backend python scripts/verify_ingestion.py --retry
"""

from __future__ import annotations

import asyncio
import datetime as dt
import logging
import sys

from sqlalchemy import func

from app.db.session import SessionLocal
from app.models.core import Company, IndexMembership
from app.models.market_data import PriceHistory, TechnicalIndicators, ValuationHistory
from app.models.ops import DataQualityFlag
from app.services.indianapi.client import IndianApiClient
from app.worker import _ingest_one_stock, _ingest_price_technicals_one

INDEX_NAME = "NIFTY1000"

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
logger = logging.getLogger(__name__)


def _active_symbols(db) -> list[str]:
    rows = (
        db.query(IndexMembership.symbol)
        .filter(IndexMembership.index_name == INDEX_NAME, IndexMembership.effective_to.is_(None))
        .all()
    )
    return sorted([r[0] for r in rows])


def _write_gap_flag(db, symbol: str, field: str, issue: str) -> None:
    today = dt.date.today()
    existing = (
        db.query(DataQualityFlag)
        .filter(
            DataQualityFlag.symbol == symbol,
            DataQualityFlag.date == today,
            DataQualityFlag.field == field,
            DataQualityFlag.issue == issue,
        )
        .one_or_none()
    )
    if existing is None:
        db.add(DataQualityFlag(symbol=symbol, date=today, field=field, issue=issue))
        db.flush()


def verify_company_fields(db, symbols: list[str]) -> dict[str, list[str]]:
    """Check which companies are missing sector, industry, or ticker_id."""
    gaps: dict[str, list[str]] = {"sector": [], "industry": [], "ticker_id": []}

    companies = db.query(Company).filter(Company.symbol.in_(symbols)).all()
    by_symbol = {c.symbol: c for c in companies}

    for symbol in symbols:
        c = by_symbol.get(symbol)
        if c is None:
            for field in gaps:
                gaps[field].append(symbol)
            continue
        if not c.sector:
            gaps["sector"].append(symbol)
        if not c.industry:
            gaps["industry"].append(symbol)
        if not c.ticker_id:
            gaps["ticker_id"].append(symbol)

    return gaps


def verify_price_data(db, symbols: list[str]) -> dict[str, list[str]]:
    """Check which symbols have no price data at all, or are missing recent data."""
    gaps: dict[str, list[str]] = {"no_price_data": [], "stale_price": []}
    today = dt.date.today()
    stale_cutoff = today - dt.timedelta(days=5)

    symbols_with_price = set(
        r[0]
        for r in db.query(PriceHistory.symbol)
        .filter(PriceHistory.symbol.in_(symbols))
        .distinct()
        .all()
    )

    for symbol in symbols:
        if symbol not in symbols_with_price:
            gaps["no_price_data"].append(symbol)
            continue

    latest_dates = dict(
        db.query(PriceHistory.symbol, func.max(PriceHistory.date))
        .filter(PriceHistory.symbol.in_(symbols))
        .group_by(PriceHistory.symbol)
        .all()
    )

    for symbol in symbols:
        if symbol in gaps["no_price_data"]:
            continue
        latest = latest_dates.get(symbol)
        if latest and latest < stale_cutoff:
            gaps["stale_price"].append(symbol)

    return gaps


def verify_technicals(db, symbols: list[str]) -> dict[str, list[str]]:
    """Check which symbols are missing technical indicators entirely."""
    gaps: dict[str, list[str]] = {"no_technicals": []}

    symbols_with_ti = set(
        r[0]
        for r in db.query(TechnicalIndicators.symbol)
        .filter(TechnicalIndicators.symbol.in_(symbols))
        .distinct()
        .all()
    )

    for symbol in symbols:
        if symbol not in symbols_with_ti:
            gaps["no_technicals"].append(symbol)

    return gaps


def verify_valuations(db, symbols: list[str]) -> dict[str, list[str]]:
    """Check which symbols have no valuation data (PE/PTB/market_cap)."""
    gaps: dict[str, list[str]] = {"no_valuation": []}

    symbols_with_val = set(
        r[0]
        for r in db.query(ValuationHistory.symbol)
        .filter(ValuationHistory.symbol.in_(symbols))
        .distinct()
        .all()
    )

    for symbol in symbols:
        if symbol not in symbols_with_val:
            gaps["no_valuation"].append(symbol)

    return gaps


def verify_snapshot_cache(db) -> dict[str, object]:
    """Check that the Redis snapshot cache exists and is reasonably fresh."""
    from app.services.screener.snapshot import get_cached_snapshot

    rows, refreshed_at = get_cached_snapshot(db)
    result: dict[str, object] = {
        "cached_rows": len(rows),
        "refreshed_at": refreshed_at,
    }

    if not rows:
        result["issue"] = "snapshot cache is empty"
    elif refreshed_at:
        refreshed = dt.datetime.fromisoformat(refreshed_at)
        age_hours = (dt.datetime.now(dt.UTC) - refreshed).total_seconds() / 3600
        result["age_hours"] = round(age_hours, 1)
        if age_hours > 6:
            result["issue"] = f"snapshot cache is {age_hours:.0f}h old"

    missing_sector = sum(1 for r in rows if not r.get("sector"))
    missing_close = sum(1 for r in rows if r.get("close") is None)
    result["missing_sector_in_cache"] = missing_sector
    result["missing_close_in_cache"] = missing_close

    return result


def run_verification(db) -> dict:
    symbols = _active_symbols(db)
    logger.info("Verifying data coverage for %d active symbols", len(symbols))

    report: dict = {"total_symbols": len(symbols), "gaps": {}}

    company_gaps = verify_company_fields(db, symbols)
    price_gaps = verify_price_data(db, symbols)
    technical_gaps = verify_technicals(db, symbols)
    valuation_gaps = verify_valuations(db, symbols)
    snapshot_info = verify_snapshot_cache(db)

    all_gaps = {**company_gaps, **price_gaps, **technical_gaps, **valuation_gaps}

    for field, missing_symbols in all_gaps.items():
        if missing_symbols:
            report["gaps"][field] = missing_symbols
            for symbol in missing_symbols:
                _write_gap_flag(db, symbol, field, "missing after ingestion")

    report["snapshot"] = snapshot_info

    db.commit()

    logger.info("=" * 60)
    logger.info("INGESTION VERIFICATION REPORT")
    logger.info("=" * 60)
    logger.info("Total active symbols: %d", len(symbols))

    if not report["gaps"]:
        logger.info("ALL CLEAR — no data gaps detected")
    else:
        for field, missing in report["gaps"].items():
            logger.warning(
                "%-20s %d missing: %s",
                field,
                len(missing),
                ", ".join(missing[:20]) + ("..." if len(missing) > 20 else ""),
            )

    logger.info(
        "Snapshot cache: %d rows, refreshed %s",
        snapshot_info["cached_rows"],
        snapshot_info.get("refreshed_at", "never"),
    )
    if snapshot_info.get("missing_sector_in_cache"):
        logger.warning(
            "  %d rows in cache missing sector", snapshot_info["missing_sector_in_cache"]
        )
    if snapshot_info.get("missing_close_in_cache"):
        logger.warning(
            "  %d rows in cache missing close price", snapshot_info["missing_close_in_cache"]
        )
    if snapshot_info.get("issue"):
        logger.warning("  Issue: %s", snapshot_info["issue"])

    logger.info("=" * 60)

    return report


async def retry_gaps(db, report: dict) -> None:
    """Retry ingestion for symbols with critical missing data."""
    gaps = report.get("gaps", {})

    stock_retry = set()
    price_retry = set()

    for symbol in gaps.get("sector", []):
        stock_retry.add(symbol)
    for symbol in gaps.get("ticker_id", []):
        stock_retry.add(symbol)
    for symbol in gaps.get("no_valuation", []):
        stock_retry.add(symbol)
    for symbol in gaps.get("no_price_data", []):
        price_retry.add(symbol)
    for symbol in gaps.get("no_technicals", []):
        price_retry.add(symbol)

    if stock_retry:
        logger.info(
            "[retry] Re-attempting stock ingestion for %d symbols: %s",
            len(stock_retry),
            ", ".join(sorted(stock_retry)),
        )
        async with IndianApiClient() as client:
            for symbol in sorted(stock_retry):
                try:
                    await _ingest_one_stock(db, client, symbol)
                    logger.info("[retry] stock OK: %s", symbol)
                except Exception:
                    logger.exception("[retry] stock FAILED again: %s", symbol)
                    db.rollback()

    if price_retry:
        logger.info(
            "[retry] Re-attempting price/technicals for %d symbols: %s",
            len(price_retry),
            ", ".join(sorted(price_retry)),
        )
        async with IndianApiClient() as client:
            for symbol in sorted(price_retry):
                try:
                    await _ingest_price_technicals_one(db, client, symbol)
                    logger.info("[retry] price OK: %s", symbol)
                except Exception:
                    logger.exception("[retry] price FAILED again: %s", symbol)
                    db.rollback()

    if stock_retry or price_retry:
        from app.services.screener.snapshot import refresh_snapshot_cache

        try:
            count = refresh_snapshot_cache(db)
            logger.info("[retry] Snapshot cache refreshed with %d rows", count)
        except Exception:
            logger.exception("[retry] Snapshot refresh failed")


async def main() -> None:
    do_retry = "--retry" in sys.argv
    db = SessionLocal()
    try:
        report = run_verification(db)
        if do_retry and report.get("gaps"):
            await retry_gaps(db, report)
            logger.info("[retry] Re-running verification after retry...")
            run_verification(db)
        elif report.get("gaps"):
            logger.info("Run with --retry to re-attempt failed symbols")
    finally:
        db.close()


asyncio.run(main())
