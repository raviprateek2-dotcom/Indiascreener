"""
Probe unknown shapes for IndianAPI analyst and forecast data:
1. /stock_forecasts
2. /stock_target_price
3. /stock (capturing analystView, recosBar, riskMeter, futureExpiryDates, futureOverviewData,
   and nested analyst fields)

Saves raw JSON to backend/scripts/output/forecast_probe.json and prints structural summaries.
"""

from __future__ import annotations

import json
import os
import pathlib
import sys
import time
import urllib.error
import urllib.parse
import urllib.request

# Find API key from env or root .env
API_KEY = os.environ.get("INDIANAPI_KEY")
if not API_KEY:
    env_file = pathlib.Path(__file__).resolve().parent.parent.parent / ".env"
    if env_file.exists():
        for line in env_file.read_text(encoding="utf-8").splitlines():
            line = line.strip()
            if line.startswith("INDIANAPI_KEY="):
                API_KEY = line.split("=", 1)[1].strip().strip('"').strip("'")
                break

if not API_KEY:
    print("ERROR: INDIANAPI_KEY not found in environment or .env", file=sys.stderr)
    sys.exit(1)

BASE_URL = os.environ.get("INDIANAPI_BASE_URL", "https://stock.indianapi.in")
HEADERS = {
    "X-Api-Key": API_KEY,
    "User-Agent": "IndiScreener-Probe/1.0",
}

OUTPUT_DIR = pathlib.Path(__file__).resolve().parent / "output"
OUTPUT_FILE = OUTPUT_DIR / "forecast_probe.json"

SAMPLE_STOCKS = ["RELIANCE", "TCS", "HDFCBANK", "SBIN", "ZYDUSWELL"]


def make_request(
    path: str, params: dict[str, str]
) -> tuple[int, dict | list | None, dict[str, str], str]:
    query = urllib.parse.urlencode(params)
    url = f"{BASE_URL}{path}?{query}"
    req = urllib.request.Request(url, headers=HEADERS)
    start = time.time()
    try:
        with urllib.request.urlopen(req, timeout=20.0) as resp:
            status_code = resp.status
            resp_headers = dict(resp.headers)
            body_bytes = resp.read()
            elapsed = f"{time.time() - start:.2f}s"
            try:
                data = json.loads(body_bytes.decode("utf-8"))
            except Exception as e:
                data = {"raw_text": body_bytes.decode("utf-8", errors="replace"), "error": str(e)}
            return status_code, data, resp_headers, elapsed
    except urllib.error.HTTPError as exc:
        status_code = exc.code
        resp_headers = dict(exc.headers)
        body = exc.read().decode("utf-8", errors="replace")
        elapsed = f"{time.time() - start:.2f}s"
        try:
            data = json.loads(body)
        except Exception:
            data = {"raw_error_body": body}
        return status_code, data, resp_headers, elapsed
    except Exception as exc:
        return 0, {"error": str(exc)}, {}, f"{time.time() - start:.2f}s"


def summarize_structure(data: object, max_depth: int = 3, current_depth: int = 0) -> object:
    if current_depth >= max_depth:
        return f"<{type(data).__name__}>"
    if isinstance(data, dict):
        summary = {}
        for k, v in data.items():
            if isinstance(v, dict):
                summary[k] = summarize_structure(v, max_depth, current_depth + 1)
            elif isinstance(v, list):
                if len(v) == 0:
                    summary[k] = "[] (empty)"
                else:
                    sample = summarize_structure(v[0], max_depth, current_depth + 1)
                    summary[k] = f"list[{len(v)} items, sample: {sample}]"
            else:
                summary[k] = f"{type(v).__name__} ({v!r})" if v is not None else "None"
        return summary
    elif isinstance(data, list):
        if len(data) == 0:
            return "[]"
        return [summarize_structure(data[0], max_depth, current_depth + 1)]
    else:
        return type(data).__name__


def run_probes():
    OUTPUT_DIR.mkdir(parents=True, exist_ok=True)
    all_results = {
        "stock_forecasts": {},
        "stock_target_price": {},
        "stock_sub_objects": {},
        "rate_limit_headers": {},
    }

    print("================================================================")
    print("PHASE 1A: PROBING /stock_forecasts and /stock_target_price")
    print("================================================================")

    # 1. Probe /stock_forecasts
    print("\n--- Probing /stock_forecasts ---")
    for symbol in SAMPLE_STOCKS:
        # Try both stock_name and name params
        for param_key in ["stock_name", "name"]:
            print(f"Calling /stock_forecasts?{param_key}={symbol} ...")
            status, data, headers, elapsed = make_request("/stock_forecasts", {param_key: symbol})
            print(f"  -> Status: {status} ({elapsed})")
            if "x-ratelimit-remaining" in headers or "ratelimit-remaining" in headers:
                all_results["rate_limit_headers"]["/stock_forecasts"] = {
                    k: v for k, v in headers.items() if "rate" in k.lower() or "limit" in k.lower()
                }
            if status == 200:
                all_results["stock_forecasts"][symbol] = {
                    "param_used": param_key,
                    "status": status,
                    "data": data,
                }
                print(f"  Structure for {symbol}:")
                print(json.dumps(summarize_structure(data), indent=2))
                break
            else:
                all_results["stock_forecasts"][f"{symbol}_{param_key}"] = {
                    "status": status,
                    "data": data,
                }
                print(f"  Non-200 response: {data}")
            time.sleep(0.3)

    # 2. Probe /stock_target_price
    print("\n--- Probing /stock_target_price ---")
    for symbol in SAMPLE_STOCKS:
        for param_key in ["stock_name", "name"]:
            print(f"Calling /stock_target_price?{param_key}={symbol} ...")
            status, data, headers, elapsed = make_request(
                "/stock_target_price", {param_key: symbol}
            )
            print(f"  -> Status: {status} ({elapsed})")
            if "x-ratelimit-remaining" in headers or "ratelimit-remaining" in headers:
                all_results["rate_limit_headers"]["/stock_target_price"] = {
                    k: v for k, v in headers.items() if "rate" in k.lower() or "limit" in k.lower()
                }
            if status == 200:
                all_results["stock_target_price"][symbol] = {
                    "param_used": param_key,
                    "status": status,
                    "data": data,
                }
                print(f"  Structure for {symbol}:")
                print(json.dumps(summarize_structure(data), indent=2))
                break
            else:
                all_results["stock_target_price"][f"{symbol}_{param_key}"] = {
                    "status": status,
                    "data": data,
                }
                print(f"  Non-200 response: {data}")
            time.sleep(0.3)

    print("\n================================================================")
    print("PHASE 1B: CAPTURING UNLOCKED /stock SUB-OBJECTS")
    print("================================================================")

    for symbol in SAMPLE_STOCKS:
        print(f"\nCalling /stock?name={symbol} ...")
        status, data, headers, elapsed = make_request("/stock", {"name": symbol})
        print(f"  -> Status: {status} ({elapsed})")
        if status == 200 and isinstance(data, dict):
            extracted = {
                "analystView": data.get("analystView"),
                "recosBar": data.get("recosBar"),
                "riskMeter": data.get("riskMeter"),
                "futureExpiryDates": data.get("futureExpiryDates"),
                "futureOverviewData": data.get("futureOverviewData"),
                "companyProfile_peerCompanyList_ratings": [
                    {
                        "companyName": p.get("companyName"),
                        "overallRating": p.get("overallRating"),
                    }
                    for p in (data.get("companyProfile", {}).get("peerCompanyList") or [])
                    if isinstance(p, dict)
                ],
                "stockDetailsReusableData_stockAnalyst": (
                    data.get("stockDetailsReusableData", {}).get("stockAnalyst")
                ),
                "stockDetailsReusableData_averageRating": (
                    data.get("stockDetailsReusableData", {}).get("averageRating")
                ),
            }
            all_results["stock_sub_objects"][symbol] = extracted
            print(f"  Sub-objects for {symbol}:")
            print(json.dumps(summarize_structure(extracted), indent=2))
        else:
            all_results["stock_sub_objects"][symbol] = {"status": status, "data": data}
            print(f"  Failed to fetch /stock for {symbol}: {data}")
        time.sleep(0.3)

    # Save to file
    OUTPUT_FILE.write_text(json.dumps(all_results, indent=2, default=str), encoding="utf-8")
    print(f"\nProbe complete! Saved output to {OUTPUT_FILE}")


if __name__ == "__main__":
    run_probes()
