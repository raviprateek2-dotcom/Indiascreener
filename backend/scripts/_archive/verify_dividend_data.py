"""
Prompt 5 needs a numeric dividend yield (CMP snapshot field). The only
dividend data ingested so far is `/corporate_actions`'s `dividends` table
(see docs/PROMPT3_DATA_DICTIONARY.md), captured as
{header: [...column names], data: [[...row values], ...]} and never
parsed further — CLAUDE.md rule 2's allowlist parser
(app/services/indianapi/parsers.py::parse_corporate_actions) deliberately
passes the table through unparsed rather than picking specific columns,
because the real column names weren't inspected at that depth yet.

Real, unresolved question this script exists to answer: Indian dividends
are commonly declared as a percentage of face value (e.g. "250%" of a
Rs 2 face-value share = Rs 5/share), not a direct rupee amount — if the
`dividends` table's numeric column is actually a percentage, computing a
per-share rupee amount also needs the company's face value, which isn't
ingested anywhere in this schema today. This script does NOT assume
either way; it captures the real header/data shape plus /stock's
embedded (thinner) dividend field for the same companies, so that
decision can be made from real evidence, not a guess.

Run: docker compose exec backend python scripts/verify_dividend_data.py
(This sandbox's network proxy blocks stock.indianapi.in -- same
constraint as every other real-API verification script in this project,
see PROJECT_STATUS.md's Prompt 3 session. Run this for real and paste
the output back.)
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

OUT_FILE = Path(__file__).parent / "output" / "prompt5_dividend_data.json"

# BAJFINANCE: continuity with the existing corporate-actions verification
# (already confirmed to have real split/bonus records back to 2006).
# ITC: one of the Nifty 100's best-known high-dividend-payout companies —
# a genuinely large declared dividend makes it obvious from the raw
# number alone whether it reads as a rupee amount or a face-value
# percentage (ITC's face value is Re 1; a "%"-convention number here
# would look implausibly large as a direct rupee figure).
SYMBOLS = ["BAJFINANCE", "ITC"]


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
for symbol in SYMBOLS:
    status, body = get("/corporate_actions", {"stock_name": symbol})
    print(f"/corporate_actions stock_name={symbol} -> {status}")
    dividends = body.get("dividends") if isinstance(body, dict) else None
    if isinstance(dividends, dict):
        print(f"  dividends.header = {dividends.get('header')}")
        sample_rows = (dividends.get("data") or [])[:5]
        print(f"  dividends.data (first 5 rows) = {json.dumps(sample_rows)}")
    results.append({"label": f"corporate_actions:{symbol}", "status_code": status, "body": body})

    status2, body2 = get("/stock", {"name": symbol})
    print(f"/stock name={symbol} -> {status2}")
    embedded = None
    if isinstance(body2, dict):
        embedded = (body2.get("stockCorporateActionData") or {}).get("dividend")
        print(
            f"  stockCorporateActionData.dividend (embedded, thinner) = "
            f"{json.dumps(embedded)[:1000]}"
        )
    results.append(
        {
            "label": f"stock_embedded_dividend:{symbol}",
            "status_code": status2,
            "body": embedded,
        }
    )

OUT_FILE.write_text(json.dumps(results, indent=2))
print(f"\nWrote {len(results)} results to {OUT_FILE}")
print(
    "\nNext: paste this script's printed output (or the contents of "
    f"{OUT_FILE.name}) back so the real column names/values can be "
    "inspected before writing any dividend-yield parsing logic."
)
