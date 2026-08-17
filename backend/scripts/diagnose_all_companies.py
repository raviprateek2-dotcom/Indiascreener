"""
Verify 100% data completeness and health for all 250 companies
across backend services and endpoints.
"""

from __future__ import annotations

from fastapi.testclient import TestClient

from app.db.session import SessionLocal
from app.main import app
from app.models.core import Company

client = TestClient(app)
db = SessionLocal()

companies = db.query(Company).order_by(Company.symbol).all()
print(f"Auditing complete payload integrity for {len(companies)} companies...")

errors: list[dict] = []
missing_summary: dict[str, list[str]] = {
    "annual_financials": [],
    "quarterly_financials": [],
    "shareholding": [],
    "valuation_history": [],
    "price_series": [],
    "dupont": [],
    "snapshot_extras": [],
    "key_metrics": [],
}

for _idx, comp in enumerate(companies, 1):
    sym = comp.symbol

    # 1. Test Company Detail endpoint
    resp = client.get(f"/companies/{sym}")
    if resp.status_code != 200:
        errors.append(
            {
                "symbol": sym,
                "endpoint": f"/companies/{sym}",
                "status": resp.status_code,
                "body": resp.text[:200],
            }
        )
        continue

    data = resp.json()
    if not data.get("financials", {}).get("annual"):
        missing_summary["annual_financials"].append(sym)
    if not data.get("financials", {}).get("quarterly"):
        missing_summary["quarterly_financials"].append(sym)
    if not data.get("shareholding", {}).get("trend"):
        missing_summary["shareholding"].append(sym)
    if not data.get("valuation_history_computed"):
        missing_summary["valuation_history"].append(sym)
    if not data.get("dupont"):
        missing_summary["dupont"].append(sym)
    if not data.get("snapshot_extras"):
        missing_summary["snapshot_extras"].append(sym)
    if not data.get("key_metrics"):
        missing_summary["key_metrics"].append(sym)

    # 2. Test Price Series endpoint
    p_resp = client.get(f"/companies/{sym}/prices?range=1y")
    if p_resp.status_code != 200:
        errors.append(
            {
                "symbol": sym,
                "endpoint": f"/companies/{sym}/prices",
                "status": p_resp.status_code,
                "body": p_resp.text[:200],
            }
        )
    else:
        p_data = p_resp.json()
        if not p_data.get("series"):
            missing_summary["price_series"].append(sym)

print(f"\n--- AUDIT RESULTS FOR {len(companies)} COMPANIES ---")
print(f"Total API Errors: {len(errors)}")
if errors:
    for e in errors[:20]:
        print("  ERROR:", e)

print("\nData Completeness Check:")
for k, v in missing_summary.items():
    print(f"  {k}: {len(v)} missing (e.g. {v[:5]})")

db.close()
