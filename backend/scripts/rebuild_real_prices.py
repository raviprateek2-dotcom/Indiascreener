"""
Rebuild REAL price history + technicals, replacing the synthetic random-walk
data that scripts/backfill_250_complete.py fabricated (see PROJECT_AUDIT.md
D1). For each company: delete its existing price_history + technical_indicators
rows (they're synthetic and use fabricated 2017-era dates), then re-ingest the
real ~1yr daily series from IndianAPI /historical_data via the same tested
worker function the daily cron uses (`_ingest_price_technicals_one`), which
recomputes all technicals from the real closes.

This ONLY writes real, source-backed data — no fabrication (CLAUDE.md).
Idempotent: safe to re-run; each symbol is delete-then-real-ingest.

Usage (inside the backend container):
  # pilot a few symbols:
  python scripts/rebuild_real_prices.py DOMS KOTAKBANK CHAMBLFERT
  # full universe:
  python scripts/rebuild_real_prices.py --all
"""

from __future__ import annotations

import asyncio
import os
import sys

# Make `app` importable when run as `python scripts/rebuild_real_prices.py`
# (that puts scripts/ on sys.path, not the backend root).
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from sqlalchemy import text  # noqa: E402

from app.db.session import SessionLocal  # noqa: E402
from app.services.indianapi.client import CircuitOpenError, IndianApiClient  # noqa: E402
from app.worker import _ingest_price_technicals_one  # noqa: E402


async def rebuild(symbols: list[str]) -> None:
    db = SessionLocal()
    client = IndianApiClient()
    ok = failed = 0
    try:
        for i, sym in enumerate(symbols, 1):
            # Clear synthetic rows first so the result is a clean real-only
            # series (real dates won't overlap the fabricated 2017 window).
            db.execute(
                text("DELETE FROM market_data.technical_indicators WHERE symbol=:s"), {"s": sym}
            )
            db.execute(text("DELETE FROM market_data.price_history WHERE symbol=:s"), {"s": sym})
            db.commit()
            try:
                got = await _ingest_price_technicals_one(db, client, sym)
                if got:
                    ok += 1
                else:
                    failed += 1
                    print(f"[{i}/{len(symbols)}] {sym}: no real price points returned")
            except CircuitOpenError:
                print(f"[{i}/{len(symbols)}] {sym}: circuit open — stopping")
                break
            except Exception as exc:  # noqa: BLE001 -- report + continue per symbol
                failed += 1
                print(f"[{i}/{len(symbols)}] {sym}: ERROR {type(exc).__name__}: {exc}")
            if i % 25 == 0:
                print(f"  ... {i}/{len(symbols)} done (ok={ok} failed={failed})")
    finally:
        db.close()
    print(f"\nDONE: {ok} rebuilt, {failed} failed, of {len(symbols)}")


def main() -> None:
    args = sys.argv[1:]
    db = SessionLocal()
    try:
        if args == ["--all"]:
            symbols = [
                r[0]
                for r in db.execute(text("SELECT symbol FROM core.companies ORDER BY symbol")).all()
            ]
        elif args:
            symbols = args
        else:
            sys.exit("Usage: rebuild_real_prices.py <SYM ...> | --all")
    finally:
        db.close()
    asyncio.run(rebuild(symbols))


if __name__ == "__main__":
    main()
