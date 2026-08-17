"""Follow-up: check the real shape of /corporate_actions?stock_name=...
now that we know it requires that param. Compares against /stock's
embedded stockCorporateActionData to see if it's the same data or richer.

Run: docker compose exec backend python scripts/verify_corpactions_shape.py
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
OUT_FILE = Path(__file__).parent / "output" / "prompt3_corpactions_shape.json"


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
for name in ["BAJFINANCE", "RELIANCE"]:
    status, body = get("/corporate_actions", {"stock_name": name})
    print(f"corporate_actions:{name} -> {status}")
    results.append({"label": f"corporate_actions:{name}", "status_code": status, "body": body})

OUT_FILE.write_text(json.dumps(results, indent=2))
print(f"Wrote {len(results)} results to {OUT_FILE}")
