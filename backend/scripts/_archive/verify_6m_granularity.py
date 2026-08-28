"""Does period=6m give daily or weekly granularity? period=1m gave daily
(21 points), period=3yr+ gave weekly. 6m is untested — needed to fix the
MACD gap (26-period slow EMA needs more than 21 daily points, which is
all period=1m provides) without guessing.

Run: docker compose exec backend env PYTHONPATH=/app python scripts/verify_6m_granularity.py
"""

from __future__ import annotations

import json
import os
import sys
import urllib.error
import urllib.parse
import urllib.request

API_KEY = os.environ.get("INDIANAPI_KEY")
if not API_KEY:
    print("INDIANAPI_KEY not set", file=sys.stderr)
    sys.exit(1)

BASE_URL = "https://stock.indianapi.in"
HEADERS = {"X-Api-Key": API_KEY}


def get(path: str, params: dict) -> tuple[int, object]:
    url = f"{BASE_URL}{path}?" + urllib.parse.urlencode(params)
    req = urllib.request.Request(url, headers=HEADERS, method="GET")
    try:
        with urllib.request.urlopen(req, timeout=20) as resp:
            body = resp.read().decode("utf-8", errors="replace")
    except urllib.error.HTTPError as exc:
        body = exc.read().decode("utf-8", errors="replace")
    return json.loads(body)


body = get("/historical_data", {"stock_name": "TCS", "period": "6m", "filter": "price"})
price_ds = next(d for d in body["datasets"] if d["metric"] == "Price")
print(f"is_weekly: {price_ds['meta'].get('is_weekly')}")
print(f"n_points: {len(price_ds['values'])}")
print("first 3:", price_ds["values"][:3])
print("last 3:", price_ds["values"][-3:])
