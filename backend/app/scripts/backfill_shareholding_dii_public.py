"""
One-time backfill for fundamentals.shareholding_pattern rows missing
dii_pct/public_pct, found live on /company/RELIANCE on 2026-08-12.

Root cause: the SHR.1 fix (parsers.py's _SHAREHOLDING_CATEGORY_MAP,
already committed) made ingest_stock_daily's shareholding parsing
correct going forward, but ingest_stock_daily writes a *new* row keyed
by (symbol, as_of_date=today) every day rather than updating an
existing row -- shareholding is a quarterly-reported figure that
doesn't actually change daily, so five consecutive days' rows for one
company are usually five snapshots of the same underlying filing. Rows
written before the parser fix landed have dii_pct/public_pct = NULL;
rows written after have real values. The fix alone can't repair
already-stored rows, and the stacked-area ShareholdingTrend.tsx chart
visibly shows this as two of its four series being empty across most
of the date range.

Real, checked at full scale before writing this (96 of 97 symbols with
any shareholding data had at least one NULL row; zero symbols had no
real row to backfill from): 318 NULL rows total, 304 safely backfillable.

Backfill rule, per NULL row: find that symbol's most recent row with a
real dii_pct. Only copy dii_pct/public_pct across if promoter_pct and
fii_pct on the NULL row exactly match that reference row (NULL-safe
equality, since some companies -- ITC, ICICI Bank, Eternal -- genuinely
have no promoter category in IndianAPI's own data and promoter_pct is
correctly NULL on every row for them). A match means the NULL row is
the same underlying quarterly filing as the reference, just captured
before the parser fix landed, so copying is filling in real data, not
guessing. A NULL row whose promoter_pct/fii_pct genuinely differ from
the reference (confirmed for 2 of ADANIENSOL's rows -- a real,
different quarter) is left alone: we have no real dii_pct/public_pct
for that quarter and must not invent one.

Idempotent: a row already matching its own reference's promoter/fii
either already has real dii_pct (excluded by the WHERE dii_pct IS NULL
scan) or gets the same values written again. Safe to re-run.

Run: docker compose exec backend env PYTHONPATH=/app python scripts/backfill_shareholding_dii_public.py
"""

from __future__ import annotations

from app.db.session import SessionLocal
from app.models.fundamentals import ShareholdingPattern


def main() -> None:
    db = SessionLocal()
    try:
        rows = (
            db.query(ShareholdingPattern)
            .order_by(ShareholdingPattern.symbol, ShareholdingPattern.as_of_date)
            .all()
        )

        # Most recent real (dii_pct IS NOT NULL) row per symbol.
        references: dict[str, ShareholdingPattern] = {}
        for row in rows:
            if row.dii_pct is not None:
                references[row.symbol] = (
                    row  # rows are date-ascending, so last write wins = most recent
                )

        backfilled = 0
        skipped = 0
        for row in rows:
            if row.dii_pct is not None:
                continue
            ref = references.get(row.symbol)
            if ref is None:
                skipped += 1
                continue
            promoter_matches = row.promoter_pct == ref.promoter_pct
            fii_matches = row.fii_pct == ref.fii_pct
            if promoter_matches and fii_matches:
                row.dii_pct = ref.dii_pct
                row.public_pct = ref.public_pct
                backfilled += 1
            else:
                skipped += 1

        db.commit()
        print(
            f"Inspected {len(rows)} shareholding_pattern rows: "
            f"{backfilled} backfilled, {skipped} left alone (different quarter or no reference)."
        )
    finally:
        db.close()


if __name__ == "__main__":
    main()
