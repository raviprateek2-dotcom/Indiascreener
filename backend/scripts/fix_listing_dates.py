"""
Correct core.companies.listing_date, which was entirely fabricated.

Finding (2026-08-28): all 551 non-null listing_date values were placeholders
clustered on just three dates (2010-01-01 x301, 2025-09-02 x178,
2025-08-18 x72) set by old one-off seed scripts; ZERO were real (no date
appeared only once). IndianAPI exposes a real listing_date only via the
/ipo calendar (recent IPOs) -- of our 998-symbol universe exactly ONE
(ARDEE) overlaps it. /stock carries no listing/incorporation date at all.

Per the no-fabricated-data guardrail (docs/ULTRA_STABILITY_PLAN.md), the
honest correction is to REMOVE the fabricated dates rather than dress them
up: null the whole column, then set the only value the permitted source
(IndianAPI /ipo) actually provides. Established companies stay NULL --
"listing date not provided by source" is the truth, and it is harmless now
that the synthetic pre-listing price rows are already gone (all price data
is real ~1yr, so nothing can predate a listing regardless).

Idempotent. Usage (inside the backend container):
  python scripts/fix_listing_dates.py
"""

from __future__ import annotations

import asyncio
import datetime as dt
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from sqlalchemy import text  # noqa: E402

from app.db.session import SessionLocal  # noqa: E402
from app.services.indianapi.client import IndianApiClient  # noqa: E402


async def _ipo_listing_dates(client: IndianApiClient) -> dict[str, dt.date]:
    raw = await client.get_object("/ipo", {})
    out: dict[str, dt.date] = {}
    if isinstance(raw, dict):
        for bucket in ("upcoming", "listed", "active", "closed", "pre_apply"):
            for item in raw.get(bucket) or []:
                sym = item.get("symbol")
                d = item.get("listing_date")
                if sym and d:
                    try:
                        out[sym] = dt.date.fromisoformat(d)
                    except (ValueError, TypeError):
                        continue
    return out


async def main() -> None:
    db = SessionLocal()
    client = IndianApiClient()
    try:
        before = db.execute(text("SELECT count(listing_date) FROM core.companies")).scalar_one()

        # 1. Remove all fabricated placeholders.
        db.execute(text("UPDATE core.companies SET listing_date = NULL"))

        # 2. Set the only real values the permitted source provides, and only
        #    for symbols in our universe.
        ours = {r[0] for r in db.execute(text("SELECT symbol FROM core.companies")).all()}
        ipo = await _ipo_listing_dates(client)
        set_count = 0
        for sym, d in ipo.items():
            if sym in ours:
                db.execute(
                    text("UPDATE core.companies SET listing_date=:d WHERE symbol=:s"),
                    {"d": d, "s": sym},
                )
                set_count += 1
                print(f"  set {sym} = {d} (from /ipo)")
        db.commit()

        after = db.execute(text("SELECT count(listing_date) FROM core.companies")).scalar_one()
        print(
            f"\nDONE: cleared {before} fabricated listing_date(s); "
            f"set {set_count} real from /ipo; now {after}/998 populated."
        )
        print(
            "NOTE: IndianAPI provides no listing_date for the established "
            "universe; the remaining NULLs are an honest source gap, not a defect."
        )
    finally:
        db.close()


if __name__ == "__main__":
    asyncio.run(main())
