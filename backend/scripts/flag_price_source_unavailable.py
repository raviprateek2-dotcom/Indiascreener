"""
Record the price-history coverage gaps that remain after the real-data
rebuild (rebuild_real_prices.py). These 11 symbols had their synthetic
random-walk rows deleted but have NO real substitute available from
IndianAPI -- either the symbol/name isn't in IndianAPI's index at all, or
only /stock (current snapshot) resolves while /historical_data returns an
empty series, or the listed entity was merged away.

Per the ultra-stability guardrail (docs/ULTRA_STABILITY_PLAN.md): a missing
vertical is *flagged with a documented, source-confirmed reason*, never
back-filled with a plausible guess and never substituted with a different
company's series (e.g. Gujarat State Petronet != Gujarat Gas). Each symbol
below was probed against /stock and /historical_data under its ticker and
several real name variants on 2026-08-28; none returned a correct series.

Recorded as ops.data_quality_flags rows using the existing
field='no_price_data' coverage convention. Idempotent: clears prior
no_price_data flags for these symbols first, then re-inserts one per symbol.

Usage (inside the backend container):
  python scripts/flag_price_source_unavailable.py
"""

from __future__ import annotations

import datetime as dt
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from sqlalchemy import text  # noqa: E402

from app.db.session import SessionLocal  # noqa: E402
from app.models.ops import DataQualityFlag  # noqa: E402

# symbol -> short, source-confirmed reason (issue is String(255))
REASONS: dict[str, str] = {
    "IDFC": "IDFC Ltd merged into IDFC First Bank (2024); standalone security not in IndianAPI historical.",
    "GUJGASLTD": "Not in IndianAPI /stock or /historical index (returns error/0 pts); no real series.",
    "IBREALEST": "Indiabulls Real Estate: no matching IndianAPI historical series under ticker or name.",
    "JCHAC": "Johnson Controls-Hitachi ACI: no matching IndianAPI historical series.",
    "SEQUENT": "Sequent Scientific: no confirmed IndianAPI historical series (possible rename unverified).",
    "SUVENPHAR": "Not in IndianAPI /stock index (returns error); no real historical series.",
    "SWANENERGY": "Not in IndianAPI /stock index (returns error); no real historical series.",
    "TV18BRDCST": "TV18 Broadcast: no matching IndianAPI historical series under ticker or name.",
    "UTISX": "Non-standard symbol (UTI Private Placement Ltd); not resolvable in IndianAPI index.",
    "VMARTS": "IndianAPI /stock has a snapshot but /historical_data returns no series.",
    "ZYDUSEWELL": "IndianAPI /stock has a snapshot but /historical_data returns no series.",
}


def main() -> None:
    today = dt.date.today()
    db = SessionLocal()
    inserted = 0
    try:
        symbols = list(REASONS)
        db.execute(
            text(
                "DELETE FROM ops.data_quality_flags "
                "WHERE field = 'no_price_data' AND symbol = ANY(:syms)"
            ),
            {"syms": symbols},
        )
        for sym, reason in REASONS.items():
            # Guard: only flag symbols that genuinely have no price rows, so
            # this can't mask a symbol that was later successfully ingested.
            n = db.execute(
                text("SELECT count(*) FROM market_data.price_history WHERE symbol=:s"),
                {"s": sym},
            ).scalar_one()
            if n > 0:
                print(f"SKIP {sym}: has {n} price rows now — not flagging as unavailable")
                continue
            db.add(
                DataQualityFlag(
                    symbol=sym,
                    date=today,
                    field="no_price_data",
                    issue="price source_unavailable: " + reason[:230],
                    raw_value=None,
                    reviewed=False,
                )
            )
            inserted += 1
        db.commit()
    finally:
        db.close()
    print(f"\nDONE: flagged {inserted}/{len(REASONS)} symbols as price source_unavailable")


if __name__ == "__main__":
    main()
