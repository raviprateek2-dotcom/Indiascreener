"""
Populate core.companies and core.index_membership from NSE's published
Nifty LargeMidcap 250 constituent sheet — the top 250 Indian companies
by market cap (Nifty 100 + Nifty Midcap 150).

Source CSV: https://www.niftyindices.com/IndexConstituent/ind_niftylargemidcap250list.csv
Downloaded manually (NSE's site needs a browser-like User-Agent; this
sandbox's network doesn't reach it, so it's a manual download-and-run
step, not an automated job — appropriate anyway, since NSE only
rebalances indices semi-annually).

Idempotent: safe to re-run when NSE publishes a rebalanced list. Existing
companies are updated in place; membership rows no longer present in the
new CSV get their effective_to closed out rather than deleted, so
history of past membership isn't lost.

On first run after the NIFTY100 → NIFTY500 migration, this script also
closes out all old NIFTY100 memberships so the system cleanly transitions.

Run: docker compose exec backend python scripts/seed_companies.py [csv_path]
Default csv_path: scripts/output/nifty500_official.csv
"""

from __future__ import annotations

import csv
import datetime as dt
import sys
from pathlib import Path

from app.db.session import SessionLocal
from app.models.core import Company, IndexMembership

INDEX_NAME = "NIFTY500"
OLD_INDEX_NAME = "NIFTY100"

csv_path = (
    Path(sys.argv[1])
    if len(sys.argv) > 1
    else Path(__file__).parent / "output" / "nifty500_official.csv"
)
if not csv_path.exists():
    print(f"CSV not found: {csv_path}", file=sys.stderr)
    sys.exit(1)

today = dt.date.today()

with open(csv_path, newline="", encoding="utf-8-sig") as f:
    rows = list(csv.DictReader(f))

if len(rows) < 200 or len(rows) > 300:
    print(
        f"Expected ~250 rows (Nifty LargeMidcap 250 CSV), got {len(rows)}. "
        "Refusing to seed — check the CSV.",
        file=sys.stderr,
    )
    sys.exit(1)

print(f"Read {len(rows)} companies from {csv_path.name}")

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

current_members = (
    db.query(IndexMembership)
    .filter(IndexMembership.index_name == INDEX_NAME, IndexMembership.effective_to.is_(None))
    .all()
)
for m in current_members:
    if m.symbol not in seen_symbols:
        m.effective_to = today
        print(f"  closed out {INDEX_NAME} membership for {m.symbol}")

old_members = (
    db.query(IndexMembership)
    .filter(
        IndexMembership.index_name == OLD_INDEX_NAME,
        IndexMembership.effective_to.is_(None),
    )
    .all()
)
if old_members:
    for m in old_members:
        m.effective_to = today
    print(f"  closed out {len(old_members)} old {OLD_INDEX_NAME} memberships (one-time migration)")

db.commit()

final_count = (
    db.query(IndexMembership)
    .filter(IndexMembership.index_name == INDEX_NAME, IndexMembership.effective_to.is_(None))
    .count()
)
print(
    f"Seeded/updated {len(rows)} companies. "
    f"Current {INDEX_NAME} active membership count: {final_count}"
)
db.close()
