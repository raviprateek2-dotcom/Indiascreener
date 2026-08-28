"""
Close the fundamentals coverage gaps (ultra-stability Step 5).

Triage of the 24 annual- / 26 quarterly- / 9 shareholding-missing companies
(probed against IndianAPI /stock on 2026-08-28):

  * BACKFILL_SAFE -- /stock returns real financials for the *correct* legal
    entity, so re-ingest via the tested _ingest_one_stock (annual + quarterly
    + shareholding + dividends + valuation from one /stock call).
  * everything else -- IndianAPI has no financials for the symbol under its
    real identity, so mark the still-missing verticals source_unavailable.
    We do NOT substitute a look-alike: e.g. our TI is Tilaknagar Industries
    (~569), NOT "Tube Investments of India" (~2839); our IRB is IRB
    Infrastructure Developers, NOT the "IRB Infrastructure Trust" that the
    IRB ticker returns. Those look-alikes are rejected on purpose.

EQUITASBNK resolves fundamentals only by full name; that name returns the
identical price series as the ticker (verified), so it is the same security
and now has a permanent INDIANAPI_SYMBOL_MAP entry.

Idempotent. Usage (inside the backend container):
  python scripts/backfill_fundamentals_gaps.py
  python scripts/backfill_fundamentals_gaps.py --no-write   # report only
"""

from __future__ import annotations

import asyncio
import datetime as dt
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from app.db.session import SessionLocal  # noqa: E402
from app.models.ops import DataQualityFlag  # noqa: E402
from app.services.data_completeness import compute_completeness_matrix  # noqa: E402
from app.services.indianapi.client import IndianApiClient  # noqa: E402
from app.worker import _ingest_one_stock  # noqa: E402

# Verified to return real financials for the correct entity (probed 2026-08-28).
BACKFILL_SAFE = ["ACL", "ALGOQUANT", "ASIANHOTNR", "EQUITASBNK", "ARDEE"]

# Symbols whose look-alike must NOT be substituted, with the reason.
WRONG_COMPANY_NOTE = {
    "TI": "Tilaknagar Industries; IndianAPI 'TI' financials are Tube Investments (different co).",
    "IRB": "IRB Infra Developers; IndianAPI 'IRB' returns IRB Infrastructure Trust (different entity).",
}

VERTICAL_FIELD = {
    "annual": "no_annual",
    "quarterly": "no_quarterly",
    "shareholding": "no_shareholding",
}


async def main() -> None:
    write = "--no-write" not in sys.argv[1:]
    db = SessionLocal()
    client = IndianApiClient()
    try:
        before = compute_completeness_matrix(db)
        b = {v: before["tally"][v] for v in ("annual", "quarterly", "shareholding")}
        print("BEFORE:", {k: {"ok": v["ok"], "missing": v["missing"]} for k, v in b.items()})

        # 1. Real backfill for the verified-safe set.
        for sym in BACKFILL_SAFE:
            try:
                await _ingest_one_stock(db, client, sym)
                db.commit()
                print(f"  backfilled {sym}")
            except Exception as exc:  # noqa: BLE001
                db.rollback()
                print(f"  {sym}: ERROR {type(exc).__name__}: {exc}")

        # 2. Flag whatever is still missing as source_unavailable.
        after = compute_completeness_matrix(db)
        today = dt.date.today()
        flagged = 0
        if write:
            # Idempotent: clear every prior fundamentals source_unavailable flag
            # first, so a symbol that was backfilled since is not left flagged.
            db.query(DataQualityFlag).filter(
                DataQualityFlag.field.in_(list(VERTICAL_FIELD.values()))
            ).delete(synchronize_session=False)
            for m in after["companies"]:
                for vertical, field in VERTICAL_FIELD.items():
                    if m["states"][vertical] != "missing":
                        continue
                    note = WRONG_COMPANY_NOTE.get(
                        m["symbol"], "IndianAPI /stock has no financials for this symbol."
                    )
                    db.add(
                        DataQualityFlag(
                            symbol=m["symbol"],
                            date=today,
                            field=field,
                            issue=(f"{vertical} source_unavailable: " + note)[:230],
                            raw_value=None,
                            reviewed=False,
                        )
                    )
                    flagged += 1
            db.commit()

        # 3. Report (recompute so source_unavailable now reflects the flags).
        final = compute_completeness_matrix(db)
        a = {v: final["tally"][v] for v in ("annual", "quarterly", "shareholding")}
        print(
            "AFTER: ",
            {
                k: {"ok": v["ok"], "missing": v["missing"], "src_unavail": v["source_unavailable"]}
                for k, v in a.items()
            },
        )
        print(f"flagged {flagged} vertical-gaps as source_unavailable" if write else "(--no-write)")
    finally:
        db.close()


if __name__ == "__main__":
    asyncio.run(main())
