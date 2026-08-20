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


# data_type = 'Actuals' | 'Estimates'
# Get full age enum from 422 errors
st, d = req(
    "/stock_forecasts",
    {
        "stock_id": "500325",
        "measure_code": "EPS",
        "period_type": "Annual",
        "data_type": "Estimates",
        "age": "0",
    },
)
print(f"Estimates/0 -> {st}: {str(d)[:400]}")
time.sleep(0.2)
st, d = req(
    "/stock_forecasts",
    {
        "stock_id": "500325",
        "measure_code": "EPS",
        "period_type": "Annual",
        "data_type": "Actuals",
        "age": "0",
    },
)
print(f"Actuals/0 -> {st}: {str(d)[:400]}")
time.sleep(0.2)
