"""
Master Live Data Update Script for Cycle 18.
Fetches fresh data across all official API pipelines:
1. Market-Wide Pulse (Trending, 52W High/Low, Price Shockers, Most Active NSE/BSE, IPOs, News)
2. Commodities (MCX futures & spot prices)
3. Mutual Funds (Schemes, Categories, NAVs)
4. Corporate Actions (Dividends, Splits, Bonuses, Rights)
5. Stock Fundamentals & Valuations (/stock)
6. Price History & Technical Indicators (/historical_data)
7. Analyst Forecasts & Price Targets (/stock_forecasts, /stock_target_price)
8. Refreshes Redis Screener Snapshot Cache
"""

from __future__ import annotations

import asyncio
import logging
import sys

from app.db.session import SessionLocal
from app.models.content import NewsArticle
from app.models.core import Company
from app.models.fundamentals import Annual, Quarterly, ShareholdingPattern
from app.models.funds import MutualFund
from app.models.market_data import (
    CorporateAction,
    DividendRecord,
    PriceHistory,
    TechnicalIndicators,
    ValuationHistory,
)
from app.models.market_pulse import Commodity
from app.services.indianapi import budget
from app.services.indianapi.budget import Priority, should_allow
from app.services.indianapi.client import (
    CircuitOpenError,
    ForbiddenEndpointError,
    IndianApiClient,
)
from app.services.screener.snapshot import refresh_snapshot_cache
from app.worker import (
    _active_symbols,
    _do_ingest_market_wide,
    _ingest_corporate_actions_one,
    _ingest_one_stock,
    _ingest_price_technicals_one,
    ingest_commodities,
    ingest_mutual_funds,
)

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(message)s",
    handlers=[logging.StreamHandler(sys.stdout)],
)
logger = logging.getLogger("update_all_data")


async def run_market_and_macro_updates() -> None:
    logger.info("=== Phase 1: Ingesting Market-Wide, Commodities, and Mutual Funds ===")
    db = SessionLocal()
    try:
        async with IndianApiClient() as client:
            s_mw, f_mw = await _do_ingest_market_wide(db, client)
            logger.info("Market-wide pulse: %d succeeded, %d failed", s_mw, f_mw)
    except Exception:
        logger.exception("Market-wide pulse ingestion failed")
    finally:
        db.close()

    try:
        await ingest_commodities({})
        logger.info("Commodities ingestion completed.")
    except Exception:
        logger.exception("Commodities ingestion failed")

    try:
        await ingest_mutual_funds({})
        logger.info("Mutual funds ingestion completed.")
    except Exception:
        logger.exception("Mutual funds ingestion failed")


async def run_corporate_actions(symbols: list[str]) -> None:
    logger.info("=== Phase 2: Ingesting Corporate Actions for %d symbols ===", len(symbols))
    db = SessionLocal()
    succeeded = failed = 0
    try:
        async with IndianApiClient() as client:
            for i, symbol in enumerate(symbols, 1):
                if not should_allow(db, Priority.STANDARD):
                    logger.warning(
                        "Budget limit reached during corporate actions at %d/%d", i, len(symbols)
                    )
                    break
                try:
                    await _ingest_corporate_actions_one(db, client, symbol)
                    succeeded += 1
                    if i % 50 == 0 or i == len(symbols):
                        logger.info(
                            "Corporate actions progress: %d/%d (succeeded: %d, failed: %d)",
                            i,
                            len(symbols),
                            succeeded,
                            failed,
                        )
                except (ForbiddenEndpointError, CircuitOpenError):
                    logger.warning(
                        "Circuit open / forbidden error, breaking corporate actions loop."
                    )
                    break
                except Exception:
                    failed += 1
                    db.rollback()
    finally:
        db.close()
    logger.info("Corporate actions finished: %d succeeded, %d failed", succeeded, failed)


async def run_stock_fundamentals_and_valuations(symbols: list[str]) -> None:
    logger.info(
        "=== Phase 3: Ingesting Stock Fundamentals & Valuations for %d symbols ===", len(symbols)
    )
    db = SessionLocal()
    succeeded = failed = 0
    try:
        async with IndianApiClient() as client:
            for i, symbol in enumerate(symbols, 1):
                if not should_allow(db, Priority.CRITICAL):
                    logger.warning(
                        "Budget limit reached during stock ingestion at %d/%d", i, len(symbols)
                    )
                    break
                try:
                    await _ingest_one_stock(db, client, symbol)
                    succeeded += 1
                    if i % 25 == 0 or i == len(symbols):
                        logger.info(
                            "Stock data progress: %d/%d (succeeded: %d, failed: %d)",
                            i,
                            len(symbols),
                            succeeded,
                            failed,
                        )
                except (ForbiddenEndpointError, CircuitOpenError):
                    logger.warning("Circuit open / forbidden error, breaking stock loop.")
                    break
                except Exception:
                    failed += 1
                    db.rollback()
    finally:
        db.close()
    logger.info("Stock data finished: %d succeeded, %d failed", succeeded, failed)


async def run_price_and_technicals(symbols: list[str]) -> None:
    logger.info(
        "=== Phase 4: Ingesting Prices & Technical Indicators for %d symbols ===", len(symbols)
    )
    db = SessionLocal()
    succeeded = failed = 0
    try:
        async with IndianApiClient() as client:
            for i, symbol in enumerate(symbols, 1):
                if not should_allow(db, Priority.CRITICAL):
                    logger.warning(
                        "Budget limit reached during price ingestion at %d/%d", i, len(symbols)
                    )
                    break
                try:
                    ok = await _ingest_price_technicals_one(db, client, symbol)
                    if ok:
                        succeeded += 1
                    else:
                        failed += 1
                    if i % 25 == 0 or i == len(symbols):
                        logger.info(
                            "Price progress: %d/%d (succeeded: %d, failed: %d)",
                            i,
                            len(symbols),
                            succeeded,
                            failed,
                        )
                except (ForbiddenEndpointError, CircuitOpenError):
                    logger.warning("Circuit open / forbidden error, breaking price loop.")
                    break
                except Exception:
                    failed += 1
                    db.rollback()
    finally:
        db.close()
    logger.info("Price & technicals finished: %d succeeded, %d failed", succeeded, failed)


def print_database_summary() -> None:
    db = SessionLocal()
    try:
        comp_count = db.query(Company).count()
        price_count = db.query(PriceHistory).count()
        tech_count = db.query(TechnicalIndicators).count()
        val_count = db.query(ValuationHistory).count()
        ann_count = db.query(Annual).count()
        qtr_count = db.query(Quarterly).count()
        sh_count = db.query(ShareholdingPattern).count()
        div_count = db.query(DividendRecord).count()
        corp_count = db.query(CorporateAction).count()
        mf_count = db.query(MutualFund).count()
        comm_count = db.query(Commodity).count()
        news_count = db.query(NewsArticle).count()
        usage = budget.current_usage(db)

        print("\n" + "=" * 60)
        print("          DATABASE DATA POPULATION SUMMARY REPORT          ")
        print("=" * 60)
        print(f"Companies in Universe:        {comp_count:,}")
        print(f"Price History Records:        {price_count:,}")
        print(f"Technical Indicator Records:  {tech_count:,}")
        print(f"Valuation History Records:    {val_count:,}")
        print(f"Annual Financial Periods:     {ann_count:,}")
        print(f"Quarterly Financial Periods:  {qtr_count:,}")
        print(f"Shareholding Snapshots:       {sh_count:,}")
        print(f"Dividend Records:             {div_count:,}")
        print(f"Corporate Action Records:     {corp_count:,}")
        print(f"Mutual Fund Schemes:          {mf_count:,}")
        print(f"Commodity Futures Records:    {comm_count:,}")
        print(f"News & Announcement Records:  {news_count:,}")
        print(f"API Monthly Usage Consumed:   {usage:,} / {budget.PROVIDER}")
        print("=" * 60 + "\n")
    finally:
        db.close()


async def main() -> None:
    logger.info("Starting Master Live Data Update...")
    db = SessionLocal()
    try:
        symbols = _active_symbols(db)
        logger.info("Loaded %d active symbols from database.", len(symbols))
    finally:
        db.close()

    # 1. Macro, Market-wide & Commodities
    await run_market_and_macro_updates()

    # 2. Corporate Actions
    await run_corporate_actions(symbols[:250])

    # 3. Stock Fundamentals & Valuations
    await run_stock_fundamentals_and_valuations(symbols[:250])

    # 4. Prices & Technical Indicators
    await run_price_and_technicals(symbols[:250])

    # 5. Screener Snapshot Redis Cache Rebuild
    logger.info("=== Phase 5: Rebuilding Redis Screener Snapshot Cache ===")
    db = SessionLocal()
    try:
        count = refresh_snapshot_cache(db)
        logger.info("Redis screener snapshot successfully rebuilt for %d companies.", count)
    finally:
        db.close()

    # 6. Summary Report
    print_database_summary()
    logger.info("Master Live Data Update complete!")


if __name__ == "__main__":
    asyncio.run(main())
