"""
Reconcile BSE Security Codes Master Script

Scans all companies in core.companies that have missing or placeholder 'BSE' exchange codes
and resolves their real numeric BSE security codes (e.g. 500325, 532540) via IndianAPI /stock.
Also ensures sector, industry, and ticker_id are populated.

Usage:
  python backend/scripts/reconcile_bse_codes.py [--limit N] [--symbol SYMBOL]
"""

from __future__ import annotations

import argparse
import asyncio
import logging

from app.db.session import SessionLocal
from app.models.core import Company
from app.services.indianapi import parsers
from app.services.indianapi.client import IndianApiClient
from app.services.screener.snapshot import refresh_snapshot_cache

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(message)s",
)
logger = logging.getLogger("reconcile_bse")


async def reconcile_bse_codes(limit: int | None = None, target_symbol: str | None = None) -> None:
    db = SessionLocal()
    try:
        query = db.query(Company).order_by(Company.symbol.asc())

        if target_symbol:
            query = query.filter(Company.symbol == target_symbol.upper())
        else:
            # Focus on companies needing numeric resolution
            all_comps = query.all()
            unresolved = [
                c
                for c in all_comps
                if not c.exchange_bse or not str(c.exchange_bse).strip().isdigit()
            ]
            logger.info("Found %d companies needing BSE code reconciliation", len(unresolved))
            comps_to_process = unresolved[:limit] if limit else unresolved

        if target_symbol:
            comps_to_process = query.all()

        total = len(comps_to_process)
        logger.info("Processing %d companies...", total)

        client = IndianApiClient()
        updated_count = 0

        try:
            for idx, comp in enumerate(comps_to_process, 1):
                sym = comp.symbol
                logger.info("[%d/%d] Fetching /stock for %s (%s)...", idx, total, sym, comp.name)

                try:
                    raw = await client.get_object("/stock", {"name": sym})
                    parsed = parsers.parse_stock(raw)

                    bse_code = parsed.get("exchange_code_bse")
                    updated = False

                    if bse_code and str(bse_code).strip().isdigit():
                        logger.info("  ✓ Found BSE Code for %s: %s", sym, bse_code)
                        comp.exchange_bse = str(bse_code).strip()
                        updated = True

                    if not comp.sector and parsed.get("industry"):
                        comp.sector = parsed["industry"]
                        updated = True

                    if not comp.industry and parsed.get("industry"):
                        comp.industry = parsed["industry"]
                        updated = True

                    if not comp.ticker_id and parsed.get("ticker_id"):
                        comp.ticker_id = parsed["ticker_id"]
                        updated = True

                    if updated:
                        db.commit()
                        updated_count += 1
                    else:
                        logger.warning("  - No numeric BSE code in /stock response for %s", sym)

                except Exception as exc:  # noqa: BLE001
                    logger.warning("  ✗ Failed to fetch /stock for %s: %s", sym, exc)

                await asyncio.sleep(0.15)
        finally:
            await client.aclose()

        logger.info("Reconciliation complete! Updated %d / %d companies", updated_count, total)

        # Refresh Screener Snapshot Cache
        logger.info("Refreshing screener snapshot cache...")
        count = refresh_snapshot_cache(db)
        logger.info("Screener snapshot cache refreshed for %d companies", count)

    finally:
        db.close()


if __name__ == "__main__":
    parser = argparse.ArgumentParser(
        description="Reconcile BSE security codes for universe companies"
    )
    parser.add_argument(
        "--limit", type=int, default=None, help="Limit number of companies to process"
    )
    parser.add_argument("--symbol", type=str, default=None, help="Process a single symbol")
    args = parser.parse_args()

    asyncio.run(reconcile_bse_codes(limit=args.limit, target_symbol=args.symbol))
