"""Quick check: is core.companies populated with the real Nifty 100 list yet?
Prompt 3 Step 1 required this before ingestion; confirming it wasn't
skipped before building the pipeline against an empty table.

Run: docker compose exec backend python scripts/check_companies.py
"""

from __future__ import annotations

from app.db.session import SessionLocal
from app.models.core import Company, IndexMembership

db = SessionLocal()
count = db.query(Company).count()
print(f"core.companies row count: {count}")
for c in db.query(Company).limit(10):
    print(" ", c.symbol, c.name)

membership_count = db.query(IndexMembership).count()
print(f"core.index_membership row count: {membership_count}")
db.close()
