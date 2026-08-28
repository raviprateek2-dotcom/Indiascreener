"""
Prompt 3, Step 1 (the prerequisite that was skipped when Step 2 started
directly): populate core.companies and core.index_membership from NSE's
own published Nifty 100 constituent sheet — not from IndianAPI, which has
no index-membership data (confirmed in docs/PROMPT3_DATA_DICTIONARY.md).

Source: https://www.niftyindices.com/IndexConstituent/ind_nifty100list.csv
Downloaded manually (NSE's site needs a browser-like User-Agent; this
sandbox's network doesn't reach it, so it's a manual download-and-run
step, not an automated job — appropriate anyway, since NSE only
rebalances this index semi-annually).

Idempotent: safe to re-run when NSE publishes a rebalanced list. Existing
companies are updated in place; membership rows no longer present in the
new CSV get their effective_to closed out rather than deleted, so
history of past membership isn't lost.

Run: docker compose exec backend python scripts/seed_nifty100.py [csv_path]
Default csv_path: scripts/output/nifty100_official.csv
"""

from __future__ import annotations

import csv
import datetime as dt
import sys
from pathlib import Path

from app.db.session import SessionLocal
from app.models.core import Company, IndexMembership

INDEX_NAME = "NIFTY100"

csv_path = (
    Path(sys.argv[1])
    if len(sys.argv) > 1
    else Path(__file__).parent / "output" / "nifty100_official.csv"
)
if not csv_path.exists():
    print(f"CSV not found: {csv_path}", file=sys.stderr)
    sys.exit(1)

today = dt.date.today()

with open(csv_path, newline="", encoding="utf-8-sig") as f:
    rows = list(csv.DictReader(f))

if len(rows) < 90 or len(rows) > 110:
    # Sanity bound on the seed data itself, not just ingested API values —
    # a Nifty *100* index with far fewer/more rows means the wrong file
    # was downloaded (e.g. Nifty 50) or NSE changed the CSV format.
    print(
        f"Expected ~100 rows, got {len(rows)}. Refusing to seed — check the CSV.", file=sys.stderr
    )
    sys.exit(1)

db = SessionLocal()
seen_symbols: set[str] = set()

for row in rows:
    symbol = row["Symbol"].strip()
    name = row["Company Name"].strip()
    industry = row["Industry"].strip() or None
    seen_symbols.add(symbol)

    company = db.get(Company, symbol)
    if company is None:
        company = Company(symbol=symbol, name=name, industry=industry, exchange_nse=symbol)
        db.add(company)
    else:
        company.name = name
        company.industry = industry
        if company.exchange_nse is None:
            company.exchange_nse = symbol

    membership = (
        db.query(IndexMembership)
        .filter(
            IndexMembership.symbol == symbol,
            IndexMembership.index_name == INDEX_NAME,
            IndexMembership.effective_to.is_(None),
        )
        .one_or_none()
    )
    if membership is None:
        db.add(IndexMembership(symbol=symbol, index_name=INDEX_NAME, effective_from=today))

# Close out membership for any symbol that was in the index before but
# isn't in this new CSV — a real removal at rebalancing, not a delete.
current_members = (
    db.query(IndexMembership)
    .filter(IndexMembership.index_name == INDEX_NAME, IndexMembership.effective_to.is_(None))
    .all()
)
for m in current_members:
    if m.symbol not in seen_symbols:
        m.effective_to = today
        print(f"  closed out membership for {m.symbol} (no longer in NSE's list)")

db.commit()

final_count = (
    db.query(IndexMembership)
    .filter(IndexMembership.index_name == INDEX_NAME, IndexMembership.effective_to.is_(None))
    .count()
)
print(
    f"Seeded/updated {len(rows)} companies. Current NIFTY100 active membership count: {final_count}"
)
db.close()
