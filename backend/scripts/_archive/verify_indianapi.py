"""
Prompt 3, Step 2: one-time, manual verification script against the real
IndianAPI. This is NOT part of the app — nothing under app/ imports it,
and it must never be wired into a live user request path
(CLAUDE.md rule 5: IndianAPI is called only from background jobs).

Run manually, once, from inside the backend container:

    docker compose exec backend python scripts/verify_indianapi.py

Uses only the standard library (urllib) deliberately, so it runs in the
existing dev container with no rebuild/dependency step needed.

Writes every raw response (status code + body, or the error) to
scripts/output/prompt3_raw_responses.json. Claude reads that file
afterward to build the real data dictionary and answer the
split-adjustment question — never assumes from docs alone.

Never calls /stock_forecasts or /stock_target_price (CLAUDE.md rule 1).
Those two endpoint names do not appear anywhere below, by design — if a
future edit to this file adds them, that's a rule violation, not a
convenience.
"""

from __future__ import annotations

import json
import os
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path

API_KEY = os.environ.get("INDIANAPI_KEY")
if not API_KEY:
    print("INDIANAPI_KEY not set in environment", file=sys.stderr)
    sys.exit(1)

BASE_URL = "https://stock.indianapi.in"  # free/hobby tier per indianapi.in

# We don't know the exact header convention yet — determine it for real
# against the cheapest endpoint before spending calls on anything else.
AUTH_HEADER_CANDIDATES: list[dict[str, str]] = [
    {"X-Api-Key": API_KEY},
    {"x-api-key": API_KEY},
    {"Authorization": f"Bearer {API_KEY}"},
]

OUT_DIR = Path(__file__).parent / "output"
OUT_DIR.mkdir(parents=True, exist_ok=True)
OUT_FILE = OUT_DIR / "prompt3_raw_responses.json"

results: list[dict] = []


def _get(path: str, params: dict | None, headers: dict[str, str]) -> tuple[int, object]:
    url = f"{BASE_URL}{path}"
    if params:
        url += "?" + urllib.parse.urlencode(params)
    req = urllib.request.Request(url, headers=headers, method="GET")
    try:
        with urllib.request.urlopen(req, timeout=20) as resp:
            body = resp.read().decode("utf-8", errors="replace")
            status = resp.status
    except urllib.error.HTTPError as exc:
        status = exc.code
        body = exc.read().decode("utf-8", errors="replace")
    try:
        parsed = json.loads(body)
    except ValueError:
        parsed = body[:2000]
    return status, parsed


def find_working_auth() -> dict[str, str]:
    for headers in AUTH_HEADER_CANDIDATES:
        try:
            status, body = _get("/trending", None, headers)
        except Exception as exc:  # noqa: BLE001 - want to see any failure and keep going
            print(f"probe {list(headers.keys())[0]} -> exception: {exc}")
            continue
        print(f"probe {list(headers.keys())[0]} -> {status}")
        if status == 200:
            return headers
        print(f"  body preview: {json.dumps(body)[:300]}")
    raise RuntimeError(
        "No auth header convention returned 200 on /trending. See probe "
        "output above for the real error bodies (they usually name the "
        "expected header) and check the IndianAPI dashboard directly."
    )


def call(label: str, path: str, params: dict | None, headers: dict[str, str]) -> None:
    try:
        status, body = _get(path, params, headers)
        results.append(
            {"label": label, "path": path, "params": params, "status_code": status, "body": body}
        )
        print(f"[{label}] {status}")
    except Exception as exc:  # noqa: BLE001 - record and keep going
        results.append({"label": label, "path": path, "params": params, "error": str(exc)})
        print(f"[{label}] ERROR: {exc}")
    time.sleep(0.3)


def main() -> None:
    headers = find_working_auth()
    print(f"Using auth header: {list(headers.keys())[0]}\n")

    # Market-wide endpoints, no params.
    call("trending", "/trending", None, headers)
    call("fetch_52_week_high_low_data", "/fetch_52_week_high_low_data", None, headers)
    call("NSE_most_active", "/NSE_most_active", None, headers)
    call("BSE_most_active", "/BSE_most_active", None, headers)
    call("price_shockers", "/price_shockers", None, headers)
    call("mutual_funds", "/mutual_funds", None, headers)
    call("commodities", "/commodities", None, headers)

    # Per-company /stock — deliberately includes a known 2023 split
    # (BAJFINANCE, 1:2 in June 2023) and a known 2023 merger
    # (HDFC Bank / HDFC Ltd) as real edge cases, not just clean examples.
    for name in ["Reliance", "TCS", "Infosys", "Bajaj Finance", "HDFC Bank"]:
        call(f"stock:{name}", "/stock", {"name": name}, headers)

    call("industry_search:TCS", "/industry_search", {"query": "Tata Consultancy"}, headers)
    call("industry_search:Reliance", "/industry_search", {"query": "Reliance"}, headers)
    call("mutual_fund_search:Nippon", "/mutual_fund_search", {"query": "Nippon"}, headers)

    # THE critical call: does IndianAPI's historical series adjust for the
    # June 2023 BAJFINANCE 1:2 split, or is it raw/unadjusted? A raw series
    # will show price roughly halving overnight around the split date; an
    # adjusted series will be continuous through it.
    call(
        "historical_data:BAJFINANCE_price_3yr",
        "/historical_data",
        {"stock_name": "BAJFINANCE", "period": "3yr", "filter": "price"},
        headers,
    )
    call(
        "historical_stats:TCS_quarter_results",
        "/historical_stats",
        {"stock_name": "TCS", "stats": "quarter_results"},
        headers,
    )

    OUT_FILE.write_text(json.dumps(results, indent=2))
    print(f"\nWrote {len(results)} results to {OUT_FILE}")


if __name__ == "__main__":
    main()
