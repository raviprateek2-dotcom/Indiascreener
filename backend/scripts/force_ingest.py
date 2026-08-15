"""One-time script: run full stock ingestion regardless of day-of-week.
Bypasses _is_business_day() to force initial data population for all 250
companies after the Nifty 100 → 250 migration.

Run: docker compose exec worker bash -c 'PYTHONPATH=/app python scripts/force_ingest.py'
"""

from __future__ import annotations

import asyncio
import logging

from app.db.session import SessionLocal
from app.services.indianapi.budget import Priority, should_allow
from app.services.indianapi.client import CircuitOpenError, ForbiddenEndpointError, IndianApiClient
from app.worker import (
    JobAlreadyRunningError,
    _active_symbols,
    _finish_job_run,
    _ingest_one_stock,
    _start_job_run,
    job_lock,
)

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
logger = logging.getLogger(__name__)


async def main() -> None:
    job_type = "ingest_stock_daily"
    try:
        with job_lock(job_type, ttl_seconds=3600):
            db = SessionLocal()
            run = _start_job_run(db, job_type)
            succeeded = failed = 0
            try:
                symbols = _active_symbols(db)
                logger.info("Starting forced ingestion for %d symbols", len(symbols))
                async with IndianApiClient() as client:
                    for i, symbol in enumerate(symbols, 1):
                        if not should_allow(db, Priority.CRITICAL):
                            logger.warning(
                                "Budget limit reached, stopping at %d/%d", i, len(symbols)
                            )
                            break
                        try:
                            await _ingest_one_stock(db, client, symbol)
                            succeeded += 1
                            if succeeded % 25 == 0:
                                logger.info("Progress: %d/%d succeeded", succeeded, len(symbols))
                        except (ForbiddenEndpointError, CircuitOpenError):
                            raise
                        except Exception:
                            logger.exception("Failed for %s", symbol)
                            failed += 1
                            db.rollback()
                _finish_job_run(db, run, succeeded, failed)
                logger.info("Done: %d succeeded, %d failed", succeeded, failed)
            except Exception as exc:
                logger.exception("Force ingest failed")
                _finish_job_run(db, run, succeeded, failed, notes=str(exc)[:255])
            finally:
                db.close()
    except JobAlreadyRunningError:
        logger.error("Job already running")


asyncio.run(main())
