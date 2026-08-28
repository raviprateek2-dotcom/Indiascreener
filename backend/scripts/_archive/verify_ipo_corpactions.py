"""
Follow-up: BUILD_PLAN.md's Prompt 3 ingestion cadence references /ipo and
/corporate_actions as endpoints, but neither appeared in the real docs
page fetched earlier (indianapi.in/documentation/indian-stock-market).
Confirm by direct call whether they actually exist on this API/plan
before designing the ingestion pipeline around them.

Run: docker compose exec backend python scripts/verify_ipo_corpactions.py
"""

from __future__ import annotations

import json
import os
import sys
import urllib.error
import urllib.request
from pathlib import Path

API_KEY = os.environ.get("INDIANAPI_KEY")
if not API_KEY:
    print("INDIANAPI_KEY not set", file=sys.stderr)
    sys.exit(1)

BASE_URL = "https://stock.indianapi.in"
HEADERS = {"X-Api-Key": API_KEY}

OUT_FILE = Path(__file__).parent / "output" / "prompt3_ipo_corpactions.json"


def get(path: str) -> tuple[int, object]:
    req = urllib.request.Request(f"{BASE_URL}{path}", headers=HEADERS, method="GET")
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
for path in ["/ipo", "/corporate_actions", "/news"]:
    status, body = get(path)
    print(f"{path} -> {status}")
    results.append({"label": path, "status_code": status, "body": body})

OUT_FILE.write_text(json.dumps(results, indent=2))
print(f"Wrote {len(results)} results to {OUT_FILE}")
