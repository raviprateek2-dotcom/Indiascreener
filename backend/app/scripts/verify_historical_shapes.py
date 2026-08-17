"""
Before writing price_history / technical_indicators ingestion: confirm
whether /historical_data's "price" filter gives full OHLC or just a
single value per date, and what the "sm" filter (technical/SMA?) and a
short period (daily granularity?) actually return. Building ingestion
against an unverified shape would be exactly the mistake this whole
prompt warns against.

Run: docker compose exec backend env PYTHONPATH=/app python scripts/verify_historical_shapes.py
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
OUT_FILE = Path(__file__).parent / "output" / "prompt3_historical_shapes.json"


def get(path: str, params: dict) -> tuple[int, object]:
    url = f"{BASE_URL}{path}?" + urllib.parse.urlencode(params)
    req = urllib.request.Request(url, headers=HEADERS, method="GET")
    try:
        with urllib.request.urlopen(req, timeout=20) as resp:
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
checks = [
    (
        "historical_data:TCS_1m_price",
        "/historical_data",
        {"stock_name": "TCS", "period": "1m", "filter": "price"},
    ),
    (
        "historical_data:TCS_1yr_sm",
        "/historical_data",
        {"stock_name": "TCS", "period": "1yr", "filter": "sm"},
    ),
]
for label, path, params in checks:
    status, body = get(path, params)
    print(f"{label} -> {status}")
    results.append({"label": label, "status_code": status, "body": body})

OUT_FILE.write_text(json.dumps(results, indent=2))
print(f"Wrote {len(results)} results to {OUT_FILE}")
