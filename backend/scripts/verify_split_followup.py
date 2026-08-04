"""
Follow-up to verify_indianapi.py: the first BAJFINANCE 3yr pull didn't
span the June 2023 1:2 split (window started Aug 2023). Pull a longer
period so the split date is actually inside the returned series, which is
the only way to tell empirically whether /historical_data returns
split-adjusted or raw prices.

Run: docker compose exec backend python scripts/verify_split_followup.py
"""

from __future__ import annotations

import json
import os
import sys
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path

API_KEY = os.environ.get("INDIANAPI_KEY")
if not API_KEY:
    print("INDIANAPI_KEY not set", file=sys.stderr)
    sys.exit(1)

BASE_URL = "https://stock.indianapi.in"
HEADERS = {"X-Api-Key": API_KEY}

OUT_FILE = Path(__file__).parent / "output" / "prompt3_split_followup.json"


def get(path: str, params: dict) -> tuple[int, object]:
    url = f"{BASE_URL}{path}?" + urllib.parse.urlencode(params)
    req = urllib.request.Request(url, headers=HEADERS, method="GET")
    try:
        with urllib.request.urlopen(req, timeout=30) as resp:
            body = resp.read().decode("utf-8", errors="replace")
            status = resp.status
    except urllib.error.HTTPError as exc:
        status = exc.code
        body = exc.read().decode("utf-8", errors="replace")
    try:
        return status, json.loads(body)
    except ValueError:
        return status, body[:2000]


results = []
for period in ["5yr", "10yr", "max"]:
    status, body = get(
        "/historical_data", {"stock_name": "BAJFINANCE", "period": period, "filter": "price"}
    )
    print(f"BAJFINANCE period={period} -> {status}")
    results.append(
        {"label": f"historical_data:BAJFINANCE_price_{period}", "status_code": status, "body": body}
    )

# Second corroborating case: INFY has a well-documented history of splits
# and bonuses (most recently a 1:1 bonus in Sept 2018). Same check.
status, body = get("/historical_data", {"stock_name": "INFY", "period": "10yr", "filter": "price"})
print(f"INFY period=10yr -> {status}")
results.append({"label": "historical_data:INFY_price_10yr", "status_code": status, "body": body})

OUT_FILE.write_text(json.dumps(results, indent=2))
print(f"Wrote {len(results)} results to {OUT_FILE}")
