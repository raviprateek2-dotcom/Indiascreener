"""
Phase 0b: Validate IndianAPI coverage for candidate companies before
adding them to the NIFTY1000 universe.

Reads a CSV of candidate symbols and probes /stock?name=SYMBOL for each.
Reports: validated (has data), needs alias, or no coverage.

Run manually inside the backend container:

    docker compose exec backend python scripts/validate_candidates.py [csv_path]

Default csv_path: scripts/output/nifty1000_candidates.csv
Expected CSV columns: Symbol (required), Company Name (optional)

Output: scripts/output/validation_report.json
"""

from __future__ import annotations

import csv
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

BASE_URL = "https://stock.indianapi.in"

csv_path = (
    Path(sys.argv[1])
    if len(sys.argv) > 1
    else Path(__file__).parent / "output" / "nifty1000_candidates.csv"
)
if not csv_path.exists():
    print(f"CSV not found: {csv_path}", file=sys.stderr)
    sys.exit(1)

OUT_DIR = Path(__file__).parent / "output"
OUT_DIR.mkdir(parents=True, exist_ok=True)
OUT_FILE = OUT_DIR / "validation_report.json"

KNOWN_ALIASES: dict[str, str] = {
    "BAJAJ-AUTO": "BAJAJ",
    "NAM-INDIA": "NIPPON",
    "LT": "LARSEN",
    "M&M": "MAHINDRA",
    "M&MFIN": "MAHFIN",
}


def _get_stock(symbol: str) -> tuple[int, dict | None]:
    params = urllib.parse.urlencode({"name": symbol})
    url = f"{BASE_URL}/stock?{params}"
    req = urllib.request.Request(url, headers={"X-Api-Key": API_KEY})
    try:
        with urllib.request.urlopen(req, timeout=20) as resp:
            body = json.loads(resp.read())
            return resp.status, body if isinstance(body, dict) else None
    except urllib.error.HTTPError as exc:
        return exc.code, None
    except (urllib.error.URLError, TimeoutError):
        return 0, None


with open(csv_path, newline="", encoding="utf-8-sig") as f:
    rows = list(csv.DictReader(f))

if not rows:
    print("CSV is empty", file=sys.stderr)
    sys.exit(1)

symbol_col = "Symbol" if "Symbol" in rows[0] else "symbol"
print(f"Read {len(rows)} candidates from {csv_path.name}")

validated: list[dict] = []
needs_alias: list[dict] = []
no_coverage: list[dict] = []
errors: list[dict] = []
alias_suggestions: dict[str, str] = {}

for i, row in enumerate(rows):
    symbol = row[symbol_col].strip().upper()
    name = row.get("Company Name", row.get("company_name", "")).strip()
    api_symbol = KNOWN_ALIASES.get(symbol, symbol)

    status, data = _get_stock(api_symbol)
    time.sleep(0.5)

    entry = {"symbol": symbol, "name": name, "api_symbol": api_symbol, "status": status}

    if status == 200 and data:
        bse_code = data.get("exchangeCodeBse", data.get("exchange_code_bse"))
        entry["bse_code"] = bse_code
        entry["has_data"] = True
        validated.append(entry)
    elif status == 200 and not data:
        entry["has_data"] = False
        no_coverage.append(entry)
    elif status in (404, 422, 400):
        entry["has_data"] = False
        no_coverage.append(entry)
    elif status == 0:
        entry["has_data"] = False
        errors.append(entry)
    else:
        entry["has_data"] = False
        no_coverage.append(entry)

    tag = "OK" if entry.get("has_data") else f"MISS({status})"
    progress = f"[{i + 1}/{len(rows)}]"
    print(f"  {progress} {symbol} → {tag}")

report = {
    "total_candidates": len(rows),
    "validated": len(validated),
    "no_coverage": len(no_coverage),
    "errors": len(errors),
    "validated_symbols": validated,
    "no_coverage_symbols": no_coverage,
    "error_symbols": errors,
    "suggested_symbol_map_additions": alias_suggestions,
}

with open(OUT_FILE, "w") as f:
    json.dump(report, f, indent=2)

print(
    f"\nResults: {len(validated)} validated, {len(no_coverage)} no coverage, {len(errors)} errors"
)
print(f"Report written to {OUT_FILE}")

if no_coverage:
    print(f"\nSymbols with no IndianAPI coverage ({len(no_coverage)}):")
    for entry in no_coverage[:20]:
        print(f"  {entry['symbol']} (HTTP {entry['status']})")
    if len(no_coverage) > 20:
        print(f"  ... and {len(no_coverage) - 20} more (see report)")
