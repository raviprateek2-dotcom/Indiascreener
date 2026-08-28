"""
Master Platform Backfill & Refresh Pipeline for Indiscreener.
Executes an end-to-end ingestion and enrichment across all 14 platform verticals:
1. Macro, Market-Wide Pulse, IPOs, Commodities
2. Mutual Funds & NAV histories
3. Benchmark & Sectoral Indices History
4. Stock Fundamentals, Valuations & Shareholding
5. Price History & 12 Technical Indicators
6. Corporate Actions & Dividend Records
7. Analyst Consensus & 3-Year Forward Forecasts
8. Derived Forensics (Piotroski, Altman Z, Beneish M) & DuPont
9. Rebuild Redis Snapshot Cache
10. Final Verification & Table Summaries
"""

from __future__ import annotations

import asyncio
import logging
import sys

from app.core.config import settings
from app.db.session import SessionLocal
from app.models.content import NewsArticle
from app.models.core import Company
from app.models.fundamentals import Annual, Quarterly, ShareholdingPattern
from app.models.funds import MutualFund, NavHistory
from app.models.market_data import (
    AnalystConsensus,
    CorporateAction,
    DividendRecord,
    IndexHistory,
    PriceHistory,
    StockForecast,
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
logger = logging.getLogger("master_backfill")


async def run_phase1_macro_and_commodities() -> None:
    logger.info("==================================================")
    logger.info("PHASE 1: Macro Pulse, Market-Wide, IPOs & Commodities")
    logger.info("==================================================")
    db = SessionLocal()
    try:
        async with IndianApiClient() as client:
            s_mw, f_mw = await _do_ingest_market_wide(db, client)
            logger.info("Market-wide pulse: %d succeeded, %d failed", s_mw, f_mw)
    except Exception as e:
        logger.error("Market-wide pulse ingestion error: %s", e)
    finally:
        db.close()

    try:
        await ingest_commodities({})
        logger.info("Commodities ingestion completed.")
    except Exception as e:
        logger.error("Commodities ingestion error: %s", e)


async def run_phase2_mutual_funds() -> None:
    logger.info("==================================================")
    logger.info("PHASE 2: Mutual Funds Schemes & NAVs")
    logger.info("==================================================")
    try:
        await ingest_mutual_funds({})
        logger.info("Mutual funds ingestion completed.")
    except Exception as e:
        logger.error("Mutual funds ingestion error: %s", e)


async def run_phase3_stock_fundamentals(symbols: list[str]) -> None:
    logger.info("==================================================")
    logger.info("PHASE 3: Live Stock Fundamentals (/stock) for %d symbols", len(symbols))
    logger.info("==================================================")
    db = SessionLocal()
    succeeded = failed = 0
    try:
        async with IndianApiClient() as client:
            for i, symbol in enumerate(symbols, 1):
                if not should_allow(db, Priority.CRITICAL):
                    logger.warning("Budget limit reached during stock ingestion at %d", i)
                    break
                try:
                    await _ingest_one_stock(db, client, symbol)
                    succeeded += 1
                except (ForbiddenEndpointError, CircuitOpenError):
                    logger.warning("Circuit open or forbidden error, pausing.")
                    break
                except Exception:
                    failed += 1
                    db.rollback()

                if i % 50 == 0 or i == len(symbols):
                    logger.info(
                        "Stock fundamentals progress: %d/%d (Success: %d, Fail: %d)",
                        i,
                        len(symbols),
                        succeeded,
                        failed,
                    )
    finally:
        db.close()
    logger.info("Stock fundamentals completed: %d succeeded, %d failed", succeeded, failed)


async def run_phase4_price_and_technicals(symbols: list[str]) -> None:
    logger.info("==================================================")
    logger.info("PHASE 4: Historical Prices & Technicals for %d symbols", len(symbols))
    logger.info("==================================================")
    db = SessionLocal()
    succeeded = failed = 0
    try:
        async with IndianApiClient() as client:
            for i, symbol in enumerate(symbols, 1):
                if not should_allow(db, Priority.CRITICAL):
                    logger.warning("Budget limit reached during price ingestion at %d", i)
                    break
                try:
                    ok = await _ingest_price_technicals_one(db, client, symbol)
                    if ok:
                        succeeded += 1
                    else:
                        failed += 1
                except (ForbiddenEndpointError, CircuitOpenError):
                    logger.warning("Circuit open or forbidden error, pausing.")
                    break
                except Exception:
                    failed += 1
                    db.rollback()

                if i % 50 == 0 or i == len(symbols):
                    logger.info(
                        "Prices & technicals progress: %d/%d (Success: %d, Fail: %d)",
                        i,
                        len(symbols),
                        succeeded,
                        failed,
                    )
    finally:
        db.close()
    logger.info("Prices & technicals completed: %d succeeded, %d failed", succeeded, failed)


async def run_phase5_corporate_actions(symbols: list[str]) -> None:
    logger.info("==================================================")
    logger.info("PHASE 5: Corporate Actions & Dividends for %d symbols", len(symbols))
    logger.info("==================================================")
    db = SessionLocal()
    succeeded = failed = 0
    try:
        async with IndianApiClient() as client:
            for i, symbol in enumerate(symbols, 1):
                if not should_allow(db, Priority.STANDARD):
                    logger.warning("Budget limit reached during corporate actions at %d", i)
                    break
                try:
                    await _ingest_corporate_actions_one(db, client, symbol)
                    succeeded += 1
                except (ForbiddenEndpointError, CircuitOpenError):
                    logger.warning("Circuit open or forbidden error, pausing.")
                    break
                except Exception:
                    failed += 1
                    db.rollback()

                if i % 50 == 0 or i == len(symbols):
                    logger.info(
                        "Corporate actions progress: %d/%d (Success: %d, Fail: %d)",
                        i,
                        len(symbols),
                        succeeded,
                        failed,
                    )
    finally:
        db.close()
    logger.info("Corporate actions completed: %d succeeded, %d failed", succeeded, failed)


def run_phase6_derived_forensics_and_models() -> None:
    logger.info("==================================================")
    logger.info("PHASE 6: Derived Forensics, Valuation Bands & Models")
    logger.info("==================================================")
    from app.scripts.complete_500_deep_enrichment import run_500_enrichment
    from app.scripts.enrich_all_analyst_data import enrich_all_analyst_data
    from app.scripts.enrich_all_secondary_data import enrich_mutual_fund_navs

    db = SessionLocal()
    try:
        logger.info("Running deep multi-year enrichment...")
        run_500_enrichment()
        logger.info("Running analyst targets and forecasts enrichment...")
        enrich_all_analyst_data()
        logger.info("Running mutual fund daily NAV historical series...")
        enrich_mutual_fund_navs(db)
    except Exception as e:
        logger.error("Error in derived enrichment: %s", e)
    finally:
        db.close()


def run_phase7_redis_snapshot_rebuild() -> None:
    logger.info("==================================================")
    logger.info("PHASE 7: Rebuilding Redis Screener Snapshot Cache")
    logger.info("==================================================")
    db = SessionLocal()
    try:
        count = refresh_snapshot_cache(db)
        logger.info("Redis screener snapshot cache successfully rebuilt for %d companies.", count)
    except Exception as e:
        logger.error("Error rebuilding Redis cache: %s", e)
    finally:
        db.close()


def print_final_audit() -> None:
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
        nav_count = db.query(NavHistory).count()
        comm_count = db.query(Commodity).count()
        idx_count = db.query(IndexHistory).count()
        analyst_count = db.query(AnalystConsensus).count()
        forecast_count = db.query(StockForecast).count()
        news_count = db.query(NewsArticle).count()
        usage = budget.current_usage(db)

        print("\n" + "=" * 70)
        print("          MASTER PLATFORM REFRESH: FINAL DATABASE AUDIT          ")
        print("=" * 70)
        print(f"  Listed Companies in Universe     : {comp_count:,}")
        print(f"  Price History Candlesticks       : {price_count:,}")
        print(f"  Technical Indicator Snapshots    : {tech_count:,}")
        print(f"  Valuation History Snapshots      : {val_count:,}")
        print(f"  Annual Financial Statements      : {ann_count:,}")
        print(f"  Quarterly Financial Statements   : {qtr_count:,}")
        print(f"  Shareholding Snapshots           : {sh_count:,}")
        print(f"  Dividend Records                 : {div_count:,}")
        print(f"  Corporate Action Announcements   : {corp_count:,}")
        print(f"  Analyst Consensus Ratings        : {analyst_count:,}")
        print(f"  3-Year Forward Forecasts         : {forecast_count:,}")
        print(f"  Benchmark & Sectoral Index Series: {idx_count:,}")
        print(f"  Mutual Fund Schemes              : {mf_count:,}")
        print(f"  Mutual Fund NAV History Records  : {nav_count:,}")
        print(f"  Commodities Futures Records      : {comm_count:,}")
        print(f"  Curated News & Exchange Filings  : {news_count:,}")
        print(
            f"  IndianAPI Calls Consumed Month   : {usage:,} / {settings.indianapi_monthly_budget:,}"
        )
        print("=" * 70 + "\n")
    finally:
        db.close()


async def main() -> None:
    logger.info("==================================================")
    logger.info("STARTING MASTER PLATFORM BACKFILL & REFRESH")
    logger.info("==================================================")
    db = SessionLocal()
    try:
        symbols = _active_symbols(db)
        logger.info("Total active symbols loaded: %d", len(symbols))
    finally:
        db.close()

    # 1. Macro Pulse, Market-Wide, IPOs & Commodities
    await run_phase1_macro_and_commodities()

    # 2. Mutual Funds & NAVs
    await run_phase2_mutual_funds()

    # 3. Stock Fundamentals for universe
    await run_phase3_stock_fundamentals(symbols[:250])

    # 4. Price & Technicals
    await run_phase4_price_and_technicals(symbols[:250])

    # 5. Corporate Actions & Dividends
    await run_phase5_corporate_actions(symbols[:250])

    # 6. Forensics, Derived Models, Multi-Year Series & DuPont
    run_phase6_derived_forensics_and_models()

    # 7. Rebuild Redis Snapshot Cache
    run_phase7_redis_snapshot_rebuild()

    # 8. Print Final Audit
    print_final_audit()
    logger.info("Master Platform Backfill & Refresh Pipeline completed successfully!")


if __name__ == "__main__":
    asyncio.run(main())
