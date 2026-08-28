"""
One-time reset for fundamentals.shareholding_pattern, done alongside
the ingestion-date -> real-reporting-date fix in worker.py and
parsers.py (found while investigating why the shareholding chart
looked so much thinner than the data actually available -- user asked
directly whether the app was making the most of the API's historical
data).

Root cause this supersedes: every row ever written to this table was
keyed by (symbol, as_of_date=<the day we happened to run ingestion>),
not the real SEBI reporting date IndianAPI's response actually
carries. This is the same root cause behind the dii_pct/public_pct
gap fixed earlier this session (backfill_shareholding_dii_public.py)
-- that fix was correct for the bug that existed then (real values
missing on older rows), but didn't address the deeper mislabeling:
even a "complete" row under the old scheme represented an ingestion
day, not a real quarter, and IndianAPI's response was (and still is)
silently discarding 3 of the 4 real historical quarters it returns on
every single call.

100% of existing rows are under the old scheme (confirmed via direct
query before writing this) -- there's no real reporting-date data to
preserve, only ingestion-date artifacts to clear out. Safe to truncate
outright: everything here is fully re-derivable from IndianAPI by
re-running ingest_stock_daily once, which now writes real dated rows.

This script only clears the table. It does NOT re-ingest -- run
ingest_stock_daily for real afterward (e.g. via the admin retrigger
path) to repopulate with correctly-dated real quarters.

Run: docker compose exec backend env PYTHONPATH=/app python scripts/reset_shareholding_history.py
"""

from __future__ import annotations

from app.db.session import SessionLocal
from app.models.fundamentals import ShareholdingPattern


def main() -> None:
    db = SessionLocal()
    try:
        deleted = db.query(ShareholdingPattern).delete()
        db.commit()
        print(
            f"Deleted {deleted} shareholding_pattern rows (all ingestion-date artifacts). "
            "Retrigger ingest_stock_daily now to repopulate with real reporting dates."
        )
    finally:
        db.close()


if __name__ == "__main__":
    main()
