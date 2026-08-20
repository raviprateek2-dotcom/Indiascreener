"""
Probe stock_id parameter variations for /stock_target_price and /stock_forecasts
"""

import json
import os
import pathlib
import time
import urllib.error
import urllib.parse
import urllib.request

API_KEY = os.environ.get("INDIANAPI_KEY")
if not API_KEY:
    env_file = pathlib.Path(__file__).resolve().parent.parent.parent / ".env"
    if env_file.exists():
        for line in env_file.read_text(encoding="utf-8").splitlines():
            line = line.strip()
            if line.startswith("INDIANAPI_KEY="):
                API_KEY = line.split("=", 1)[1].strip().strip('"').strip("'")
                break

BASE_URL = "https://stock.indianapi.in"
HEADERS = {"X-Api-Key": API_KEY, "User-Agent": "IndiScreener-Probe/1.0"}


def make_request(path: str, params: dict[str, str]):
    query = urllib.parse.urlencode(params)
    url = f"{BASE_URL}{path}?{query}"
    req = urllib.request.Request(url, headers=HEADERS)
    start = time.time()
    try:
        with urllib.request.urlopen(req, timeout=15.0) as resp:
            data = json.loads(resp.read().decode("utf-8"))
            return resp.status, data, dict(resp.headers), f"{time.time() - start:.2f}s"
    except urllib.error.HTTPError as exc:
        body = exc.read().decode("utf-8", errors="replace")
        try:
            data = json.loads(body)
        except Exception:
            data = {"raw": body}
        return exc.code, data, dict(exc.headers), f"{time.time() - start:.2f}s"
    except Exception as exc:
        return 0, {"error": str(exc)}, {}, f"{time.time() - start:.2f}s"


# First get RELIANCE raw /stock to find all possible IDs
status, stock_data, _, _ = make_request("/stock", {"name": "RELIANCE"})
print(f"/stock status: {status}")

candidate_ids = []
if isinstance(stock_data, dict):
    # Check tickerId from corporate actions
    scad = stock_data.get("stockCorporateActionData") or {}
    for _k, v in scad.items():
        if isinstance(v, list) and v:
            for item in v:
                if isinstance(item, dict) and item.get("tickerId"):
                    candidate_ids.append(("tickerId", item["tickerId"]))
                    break
            if candidate_ids:
                break

    cp = stock_data.get("companyProfile") or {}
    if cp.get("exchangeCodeNse"):
        candidate_ids.append(("exchangeCodeNse", cp["exchangeCodeNse"]))
    if cp.get("exchangeCodeBse"):
        candidate_ids.append(("exchangeCodeBse", cp["exchangeCodeBse"]))
    if cp.get("isInId"):
        candidate_ids.append(("isInId", cp["isInId"]))

print(f"Candidate IDs for RELIANCE: {candidate_ids}")

# Also check /industry_search for RELIANCE id
status_ind, ind_data, _, _ = make_request("/industry_search", {"query": "Reliance"})
if isinstance(ind_data, list) and ind_data:
    for item in ind_data:
        if isinstance(item, dict) and item.get("id"):
            candidate_ids.append((f"industry_search_id ({item.get('commonName')})", item["id"]))

print(f"All candidate IDs: {candidate_ids}")

# Now test /stock_target_price with each candidate stock_id
print("\n--- Testing /stock_target_price with candidate stock_ids ---")
target_results = {}
for label, sid in candidate_ids:
    print(f"Trying /stock_target_price?stock_id={sid} ({label})...")
    st, res, hdrs, el = make_request("/stock_target_price", {"stock_id": str(sid)})
    print(f"  -> Status {st} ({el}): {res}")
    target_results[f"{label}:{sid}"] = {"status": st, "data": res}
    time.sleep(0.2)

# Also test /stock_forecasts
print("\n--- Testing /stock_forecasts parameter combinations ---")
forecast_results = {}
# Try variations
for _label, sid in candidate_ids[:3]:
    for m_code in ["EPS", "REV", "SALES", "NET_INCOME", "EBITDA", "1", "2", "3"]:
        for p_type in ["Annual", "Quarterly", "A", "Q", "1", "2", "annually", "quarterly"]:
            for d_type in ["mean", "estimate", "forecast", "actual", "1", "2", "cons"]:
                for age_val in ["0", "current", "latest", "1m", "all", "1", "2"]:
                    params = {
                        "stock_id": str(sid),
                        "measure_code": m_code,
                        "period_type": p_type,
                        "data_type": d_type,
                        "age": age_val,
                    }
                    st, res, hdrs, el = make_request("/stock_forecasts", params)
                    if st == 200:
                        print(f"  SUCCESS! /stock_forecasts with params {params} -> {res}")
                        forecast_results[f"{sid}_{m_code}_{p_type}_{d_type}_{age_val}"] = res
                        break
                    elif st != 422:
                        print(f"  Status {st} with params {params} -> {res}")
                if 200 in [
                    r.get("status") for r in forecast_results.values() if isinstance(r, dict)
                ]:
                    break
            if forecast_results:
                break
        if forecast_results:
            break
    if forecast_results:
        break

output = {
    "candidate_ids": candidate_ids,
    "target_price_probes": target_results,
    "forecast_probes": forecast_results,
}
pathlib.Path("backend/scripts/output/stock_id_probe.json").write_text(
    json.dumps(output, indent=2, default=str), encoding="utf-8"
)
print("Probe output saved to backend/scripts/output/stock_id_probe.json")
