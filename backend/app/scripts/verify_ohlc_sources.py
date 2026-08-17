"""
Re-verify, against the real IndianAPI, whether ANY endpoint or filter
exposes open/high/low data that Prompt 3's pass missed.

docs/PROMPT3_DATA_DICTIONARY.md concluded there is none, based on
filters actually called (price/pe/sm/evebitda/ptb/mcs). That conclusion
is only as good as the filters tried, so this script does two things
that pass didn't:

1. Probes `/historical_data` with plausible *untested* filter values, on
   the chance an undocumented one returns candles.
2. Recursively walks every response and reports any key whose name looks
   like OHLC, at any nesting depth — rather than eyeballing top-level
   fields. A missed nested field is exactly how "no source exists" goes
   wrong.

Deliberately read-only, stdlib-only, and it never calls the two
forbidden endpoints (/stock_forecasts, /stock_target_price) --
CLAUDE.md rule 1.

Usage (inside the backend container, INDIANAPI_KEY already in env):
    python scripts/verify_ohlc_sources.py
Writes scripts/output/prompt5_ohlc_probe.json
"""

from __future__ import annotations

import json
import os
import pathlib
import re
import sys
import time
import urllib.error
import urllib.parse
import urllib.request

API_KEY = os.environ.get("INDIANAPI_KEY")
if not API_KEY:
    print("INDIANAPI_KEY not set", file=sys.stderr)
    sys.exit(1)

BASE = "https://stock.indianapi.in"
HEADERS = {"X-Api-Key": API_KEY}
SYMBOL = "BAJFINANCE"

# Keys that would indicate real OHLC.
#
# The first version of this pattern required a separator or boundary
# around the word, which silently missed every camelCase key --
# `openPrice`, `dayHigh`, `prevClose` would all have been reported as
# "no match". That is exactly the false negative this script exists to
# prevent, so the pattern is now a plain substring search: a false
# positive costs one line of output, a false negative costs the feature.
OHLC_PATTERN = re.compile(r"(open|high|low|ohlc|candle)", re.IGNORECASE)

# Blocks worth dumping in full regardless of key matching -- /stock's
# reusable block is where the day's high/low actually turned up.
FULL_DUMP_KEYS = ("stockDetailsReusableData", "currentPrice")

# Documented filters (already covered in Prompt 3) plus plausible
# untested guesses. Unknown filters are expected to error or return the
# default -- that's a real answer, not a failure.
FILTERS = [
    "price",  # known: Price/DMA50/DMA200/Volume
    "ohlc",
    "candle",
    "candles",
    "candlestick",
    "intraday",
    "daily",
    "open",
    "high",
    "low",
    "volume",
]

ENDPOINTS: list[tuple[str, dict]] = [
    ("/stock", {"name": SYMBOL}),
    ("/historical_stats", {"stock_name": SYMBOL, "stats": "quarter_results"}),
    ("/fetch_52_week_high_low_data", {}),
    ("/NSE_most_active", {}),
    ("/BSE_most_active", {}),
    ("/price_shockers", {}),
]


def is_error_body(raw: object) -> bool:
    """
    IndianAPI answers some bad requests with HTTP 200 and an `error` key
    rather than a status code. Treating those as successes is how a probe
    reports "no OHLC found here" about a response it never actually got.

    The 2026-08-03 run hit exactly this: `filter=price` -- the control
    case, known to return four real series -- came back `{"error": ...}`,
    and the script recorded ok=True with zero hits, indistinguishable in
    the output from a genuine "looked, found nothing".
    """
    return isinstance(raw, dict) and "error" in raw


def get(path: str, params: dict) -> object:
    url = f"{BASE}{path}"
    if params:
        url = f"{url}?{urllib.parse.urlencode(params)}"
    req = urllib.request.Request(url, headers=HEADERS)
    with urllib.request.urlopen(req, timeout=45) as resp:
        return json.loads(resp.read().decode("utf-8"))


def find_ohlc_keys(node: object, path: str = "") -> list[str]:
    """Every key anywhere in the tree whose name looks like OHLC."""
    hits: list[str] = []
    if isinstance(node, dict):
        for key, value in node.items():
            here = f"{path}.{key}" if path else str(key)
            if OHLC_PATTERN.search(str(key)):
                sample = value
                if isinstance(sample, dict | list):
                    sample = f"<{type(sample).__name__} len={len(sample)}>"
                hits.append(f"{here} = {sample!r}")
            hits.extend(find_ohlc_keys(value, here))
    elif isinstance(node, list):
        # First two elements only -- long series repeat the same shape.
        for i, item in enumerate(node[:2]):
            hits.extend(find_ohlc_keys(item, f"{path}[{i}]"))
    return hits


def collect_full_dumps(node: object, out: dict, path: str = "") -> None:
    """
    Capture whole blocks named in FULL_DUMP_KEYS, wherever they appear.
    Key-name matching alone can't tell whether `high`/`low` are the day's
    range or a 52-week band -- only the surrounding fields can, so those
    blocks get stored verbatim for inspection.
    """
    if isinstance(node, dict):
        for key, value in node.items():
            here = f"{path}.{key}" if path else str(key)
            if key in FULL_DUMP_KEYS:
                out[here] = value
            collect_full_dumps(value, out, here)
    elif isinstance(node, list):
        for i, item in enumerate(node[:1]):
            collect_full_dumps(item, out, f"{path}[{i}]")


def top_level_shape(node: object) -> object:
    if isinstance(node, dict):
        return sorted(node.keys())
    if isinstance(node, list):
        return f"<list len={len(node)}>"
    return type(node).__name__


def main() -> None:
    results: dict = {"historical_data_filters": {}, "endpoints": {}}

    for filter_value in FILTERS:
        params = {"stock_name": SYMBOL, "period": "1m", "filter": filter_value}
        entry: dict = {"params": params}
        try:
            raw = get("/historical_data", params)
            entry["ok"] = not is_error_body(raw)
            if not entry["ok"]:
                entry["error"] = f"200 with error body: {raw}"
            entry["shape"] = top_level_shape(raw)
            if isinstance(raw, dict) and "datasets" in raw:
                entry["dataset_names"] = [
                    d.get("metric") for d in raw.get("datasets", []) if isinstance(d, dict)
                ]
            entry["ohlc_key_hits"] = find_ohlc_keys(raw)
        except urllib.error.HTTPError as exc:
            entry["ok"] = False
            entry["error"] = f"HTTP {exc.code}"
        except Exception as exc:  # noqa: BLE001 - probe script, report anything
            entry["ok"] = False
            entry["error"] = repr(exc)
        results["historical_data_filters"][filter_value] = entry
        print(f"/historical_data filter={filter_value}: {entry.get('error') or 'ok'}")
        time.sleep(1.0)  # be polite to a paid, rate-limited API

    for path, params in ENDPOINTS:
        entry = {"params": params}
        try:
            raw = get(path, params)
            entry["ok"] = True
            entry["shape"] = top_level_shape(raw)
            entry["ohlc_key_hits"] = find_ohlc_keys(raw)
            dumps: dict = {}
            collect_full_dumps(raw, dumps)
            if dumps:
                entry["full_blocks"] = dumps
        except urllib.error.HTTPError as exc:
            entry["ok"] = False
            entry["error"] = f"HTTP {exc.code}"
        except Exception as exc:  # noqa: BLE001
            entry["ok"] = False
            entry["error"] = repr(exc)
        results["endpoints"][path] = entry
        print(f"{path}: {entry.get('error') or 'ok'}")
        time.sleep(1.0)

    out_dir = pathlib.Path(__file__).parent / "output"
    out_dir.mkdir(exist_ok=True)
    out_path = out_dir / "prompt5_ohlc_probe.json"
    out_path.write_text(json.dumps(results, indent=2, default=str), encoding="utf-8")

    print("\n=== ANY OHLC-LOOKING KEYS FOUND? ===")
    found_any = False
    for group in ("historical_data_filters", "endpoints"):
        for name, entry in results[group].items():
            hits = entry.get("ohlc_key_hits") or []
            if hits:
                found_any = True
                print(f"\n{group} :: {name}")
                for hit in hits[:20]:
                    print(f"  {hit}")
    # `filter=price` is the control: Prompt 3 captured it returning four
    # real series (Price/DMA50/DMA200/Volume), so if it fails here the
    # whole /historical_data half of this run tested nothing. Without this
    # check a totally failed run prints the same reassuring last line as a
    # successful one -- which is the failure mode this script exists to
    # avoid, reproduced inside the script itself.
    control = results["historical_data_filters"].get("price", {})
    if not control.get("ok"):
        print(
            "\n!! CONTROL FAILED: /historical_data?filter=price did not return data"
            f" ({control.get('error')}). The filter probes below prove nothing --"
            " rerun before drawing any conclusion from them."
        )
    elif not found_any:
        print("None. Prompt 3's conclusion holds: no OHLC source in IndianAPI.")
    print(f"\nFull output: {out_path}")


if __name__ == "__main__":
    main()
