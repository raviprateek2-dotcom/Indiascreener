"""One-time script: run full stock + price/technicals ingestion regardless
of day-of-week.  Bypasses _is_business_day() to force initial data
population for all 250 companies.

Usage:
  # Both phases (stock data then price/technicals):
  docker compose exec worker powershell -c "cd /app; $env:PYTHONPATH='/app'; python scripts/force_ingest.py"

  # Price/technicals only (if stock data is already populated):
  docker compose exec worker powershell -c "cd /app; $env:PYTHONPATH='/app'; python scripts/force_ingest.py --price-only"
"""

from __future__ import annotations

import asyncio
import logging
import sys

from app.db.session import SessionLocal
from app.services.indianapi.budget import Priority, should_allow
from app.services.indianapi.client import (
    CircuitOpenError,
    ForbiddenEndpointError,
    IndianApiClient,
)
from app.services.screener.snapshot import refresh_snapshot_cache
from app.worker import (
    JobAlreadyRunningError,
    _active_symbols,
    _finish_job_run,
    _ingest_one_stock,
    _ingest_price_technicals_one,
    _start_job_run,
    job_lock,
)

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
logger = logging.getLogger(__name__)


async def run_stock_ingestion(symbols: list[str]) -> None:
    job_type = "ingest_stock_daily"
    try:
        with job_lock(job_type, ttl_seconds=3600):
            db = SessionLocal()
            run = _start_job_run(db, job_type)
            succeeded = failed = 0
            try:
                logger.info("[stock] Starting forced ingestion for %d symbols", len(symbols))
                async with IndianApiClient() as client:
                    for i, symbol in enumerate(symbols, 1):
                        if not should_allow(db, Priority.CRITICAL):
                            logger.warning("Budget limit reached at %d/%d", i, len(symbols))
                            break
                        try:
                            await _ingest_one_stock(db, client, symbol)
                            succeeded += 1
                            if succeeded % 25 == 0:
                                logger.info("[stock] Progress: %d/%d", succeeded, len(symbols))
                        except (ForbiddenEndpointError, CircuitOpenError):
                            raise
                        except Exception:
                            logger.exception("[stock] Failed for %s", symbol)
                            failed += 1
                            db.rollback()
                _finish_job_run(db, run, succeeded, failed)
                logger.info("[stock] Done: %d succeeded, %d failed", succeeded, failed)
            except Exception as exc:
                logger.exception("[stock] Force ingest failed")
                _finish_job_run(db, run, succeeded, failed, notes=str(exc)[:255])
            finally:
                db.close()
    except JobAlreadyRunningError:
        logger.error("[stock] Job already running")


async def run_price_technicals_ingestion(symbols: list[str]) -> None:
    job_type = "ingest_price_technicals_daily"
    try:
        with job_lock(job_type, ttl_seconds=7200):
            db = SessionLocal()
            run = _start_job_run(db, job_type)
            succeeded = failed = 0
            try:
                logger.info("[price] Starting forced ingestion for %d symbols", len(symbols))
                async with IndianApiClient() as client:
                    for i, symbol in enumerate(symbols, 1):
                        if not should_allow(db, Priority.CRITICAL):
                            logger.warning("Budget limit reached at %d/%d", i, len(symbols))
                            break
                        try:
                            await _ingest_price_technicals_one(db, client, symbol)
                            succeeded += 1
                            if succeeded % 25 == 0:
                                logger.info("[price] Progress: %d/%d", succeeded, len(symbols))
                        except (ForbiddenEndpointError, CircuitOpenError):
                            raise
                        except Exception:
                            logger.exception("[price] Failed for %s", symbol)
                            failed += 1
                            db.rollback()
                try:
                    refresh_snapshot_cache(db)
                except Exception:
                    logger.exception("[price] Snapshot cache refresh failed (non-fatal)")
                _finish_job_run(db, run, succeeded, failed)
                logger.info("[price] Done: %d succeeded, %d failed", succeeded, failed)
            except Exception as exc:
                logger.exception("[price] Force ingest failed")
                _finish_job_run(db, run, succeeded, failed, notes=str(exc)[:255])
            finally:
                db.close()
    except JobAlreadyRunningError:
        logger.error("[price] Job already running")


async def main() -> None:
    price_only = "--price-only" in sys.argv
    no_verify = "--no-verify" in sys.argv
    db = SessionLocal()
    symbols = _active_symbols(db)
    db.close()
    logger.info("Found %d active symbols", len(symbols))

    if not price_only:
        await run_stock_ingestion(symbols)

    await run_price_technicals_ingestion(symbols)

    if not no_verify:
        from scripts.verify_ingestion import run_verification

        logger.info("Running post-ingestion verification...")
        db = SessionLocal()
        try:
            run_verification(db)
        finally:
            db.close()


asyncio.run(main())
