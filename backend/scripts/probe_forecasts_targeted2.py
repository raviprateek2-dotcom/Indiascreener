import json
import pathlib
import time
import urllib.error
import urllib.parse
import urllib.request

API_KEY = ""
for line in pathlib.Path(".env").read_text(encoding="utf-8").splitlines():
    if line.startswith("INDIANAPI_KEY="):
        API_KEY = line.split("=", 1)[1].strip().strip('"').strip("'")
        break

HEADERS = {"X-Api-Key": API_KEY}


def req(path, params):
    url = "https://stock.indianapi.in" + path + "?" + urllib.parse.urlencode(params)
    try:
        with urllib.request.urlopen(urllib.request.Request(url, headers=HEADERS), timeout=15) as r:
            return r.status, json.loads(r.read())
    except urllib.error.HTTPError as e:
        return e.code, json.loads(e.read())


combos = [
    ("500325", "EPS", "Annual", "Mean", "0"),
    ("500325", "EPS", "Annual", "Consensus", "0"),
    ("500325", "EPS", "Interim", "Mean", "0"),
    ("500325", "EPS", "Annual", "Mean", "Latest"),
    ("500325", "EPS", "Annual", "Mean", "1"),
    ("500325", "EPS", "Annual", "Mean", "2"),
    ("500325", "DPS", "Annual", "Mean", "0"),
    ("500325", "EBI", "Annual", "Mean", "0"),
]

results = {}
for stock_id, mc, pt, dt, age in combos:
    p = {"stock_id": stock_id, "measure_code": mc, "period_type": pt, "data_type": dt, "age": age}
    st, data = req("/stock_forecasts", p)
    key = f"{stock_id}|{mc}|{pt}|{dt}|{age}"
    results[key] = {"status": st, "data": data}
    mark = "OK" if st == 200 else "FAIL"
    print(f"[{mark}] {key} -> {st}: {str(data)[:200]}")
    time.sleep(0.2)

pathlib.Path("backend/scripts/output/forecast_targeted2.json").write_text(
    json.dumps(results, indent=2), encoding="utf-8"
)
print("done")
