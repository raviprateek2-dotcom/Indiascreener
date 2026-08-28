"""
Seed the NIFTY1000 universe from a validated CSV of ~1000 companies.

Follows the seed_companies.py CSV-driven pattern (NOT the hardcoded-list
complete_500_master_universe.py pattern). Additive: never deletes or modifies
existing NIFTY500/NIFTY50/sectoral memberships — those are used for tier
detection and cap_tier derivation.

Run: docker compose exec backend python scripts/seed_nifty1000.py [csv_path]
Default csv_path: scripts/output/nifty1000_universe.csv

Expected CSV columns: Symbol, Company Name, Industry (optional), ISIN (optional)

Idempotent: safe to re-run. Existing companies are updated in place;
membership rows no longer present in the new CSV get their effective_to
closed out rather than deleted.
"""

from __future__ import annotations

import csv
import datetime as dt
import sys
from pathlib import Path

from app.db.session import SessionLocal
from app.models.core import Company, IndexMembership

INDEX_NAME = "NIFTY1000"
OLD_INDEX_NAME = "NIFTY500"

csv_path = (
    Path(sys.argv[1])
    if len(sys.argv) > 1
    else Path(__file__).parent / "output" / "nifty1000_universe.csv"
)
if not csv_path.exists():
    print(f"CSV not found: {csv_path}", file=sys.stderr)
    sys.exit(1)

today = dt.date.today()

with open(csv_path, newline="", encoding="utf-8-sig") as f:
    rows = list(csv.DictReader(f))

if len(rows) < 900 or len(rows) > 1100:
    print(
        f"Expected ~1000 rows, got {len(rows)}. " "Refusing to seed — check the CSV.",
        file=sys.stderr,
    )
    sys.exit(1)

print(f"Read {len(rows)} companies from {csv_path.name}")

db = SessionLocal()
seen_symbols: set[str] = set()
created = 0
updated = 0

for row in rows:
    symbol = row["Symbol"].strip()
    name = row.get("Company Name", row.get("company_name", "")).strip()
    industry = (row.get("Industry", row.get("industry", "")) or "").strip() or None
    seen_symbols.add(symbol)

    company = db.get(Company, symbol)
    if company is None:
        company = Company(symbol=symbol, name=name, industry=industry, exchange_nse=symbol)
        db.add(company)
        created += 1
    else:
        company.name = name
        if industry:
            company.industry = industry
        if company.exchange_nse is None:
            company.exchange_nse = symbol
        updated += 1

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
departed = 0
for m in current_members:
    if m.symbol not in seen_symbols:
        m.effective_to = today
        departed += 1
        print(f"  closed out {INDEX_NAME} membership for {m.symbol}")

db.commit()

final_count = (
    db.query(IndexMembership)
    .filter(IndexMembership.index_name == INDEX_NAME, IndexMembership.effective_to.is_(None))
    .count()
)
nifty500_count = (
    db.query(IndexMembership)
    .filter(IndexMembership.index_name == OLD_INDEX_NAME, IndexMembership.effective_to.is_(None))
    .count()
)
print(
    f"\nSummary: {created} new companies, {updated} updated, {departed} departed."
    f"\nActive {INDEX_NAME} memberships: {final_count}"
    f"\nActive {OLD_INDEX_NAME} memberships: {nifty500_count} (unchanged)"
)
db.close()
