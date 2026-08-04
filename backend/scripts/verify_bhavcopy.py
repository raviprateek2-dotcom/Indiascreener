"""
Prompt 4, Task 30: verify NSE Bhavcopy's real URL and file format before
writing any parser against it -- CLAUDE.md's amended data-source rule
(2026-08-03) permits Bhavcopy for OHLC only, but NSE has changed its
Bhavcopy URL/format more than once over the years, and this project has
already been burned once by trusting an assumed shape over a real
response (the split-adjustment date correction in
docs/PROMPT3_DATA_DICTIONARY.md). Don't build the ingestion parser until
this script's real output is captured and reviewed.

Tries both the legacy per-day archive URL and the newer "UDiFF" bulk
format NSE introduced, across the last several weekday dates (in case
today's/yesterday's file isn't published yet), with a browser-like
User-Agent and a real cookie jar seeded by first visiting nseindia.com's
homepage -- NSE's site is known to reject requests that look
non-browser-like (same as niftyindices.com in Prompt 3).

Stdlib-only, not imported by the app, never on a live request path.
Real network access needed -- this sandbox's proxy blocks
archives.nseindia.com and nsearchives.nseindia.com (confirmed:
403 blocked-by-allowlist on both), so this has to be run for real,
same as scripts/seed_nifty100.py's niftyindices.com fetch.

Run: docker compose exec backend env PYTHONPATH=/app python scripts/verify_bhavcopy.py
"""

from __future__ import annotations

import datetime as dt
import http.cookiejar
import io
import urllib.error
import urllib.request
import zipfile

USER_AGENT = (
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
    "(KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36"
)

MONTH_ABBR_UPPER = [
    "JAN",
    "FEB",
    "MAR",
    "APR",
    "MAY",
    "JUN",
    "JUL",
    "AUG",
    "SEP",
    "OCT",
    "NOV",
    "DEC",
]


def _candidate_urls(d: dt.date) -> list[tuple[str, str]]:
    yyyy, mon3, dd = d.strftime("%Y"), MONTH_ABBR_UPPER[d.month - 1], d.strftime("%d")
    yyyymmdd = d.strftime("%Y%m%d")
    return [
        (
            "legacy-archives",
            f"https://archives.nseindia.com/content/historical/EQUITIES/{yyyy}/{mon3}/cm{dd}{mon3}{yyyy}bhav.csv.zip",
        ),
        (
            "udiff-nsearchives",
            f"https://nsearchives.nseindia.com/content/cm/BhavCopy_NSE_CM_0_0_0_{yyyymmdd}_F_0000.csv.zip",
        ),
    ]


def _last_n_weekdays(n: int) -> list[dt.date]:
    days: list[dt.date] = []
    cursor = dt.date.today()
    while len(days) < n:
        if cursor.weekday() < 5:  # Mon-Fri
            days.append(cursor)
        cursor -= dt.timedelta(days=1)
    return days


def _build_opener() -> urllib.request.OpenerDirector:
    jar = http.cookiejar.CookieJar()
    opener = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(jar))
    opener.addheaders = [("User-Agent", USER_AGENT)]
    return opener


def _seed_cookies(opener: urllib.request.OpenerDirector) -> None:
    try:
        opener.open("https://www.nseindia.com/", timeout=15).read()
    except Exception as exc:  # noqa: BLE001
        print(f"  (cookie-seed visit to nseindia.com homepage failed, continuing anyway: {exc})")


def _try_url(opener: urllib.request.OpenerDirector, label: str, url: str) -> None:
    print(f"  [{label}] {url}")
    try:
        req = urllib.request.Request(url, headers={"Referer": "https://www.nseindia.com/"})
        resp = opener.open(req, timeout=20)
        raw = resp.read()
        print(
            f"    HTTP {resp.status}, {len(raw)} bytes, content-type={resp.headers.get('Content-Type')}"
        )
        if url.endswith(".zip"):
            try:
                with zipfile.ZipFile(io.BytesIO(raw)) as zf:
                    names = zf.namelist()
                    print(f"    zip contains: {names}")
                    if names:
                        with zf.open(names[0]) as f:
                            lines = f.read().decode("utf-8", errors="replace").splitlines()
                            print(f"    {names[0]}: {len(lines)} lines")
                            print(f"    header: {lines[0] if lines else '(empty)'}")
                            print(
                                f"    sample row: {lines[1] if len(lines) > 1 else '(no data rows)'}"
                            )
            except zipfile.BadZipFile:
                print(f"    NOT a valid zip -- first 200 bytes: {raw[:200]!r}")
    except urllib.error.HTTPError as exc:
        print(f"    HTTPError {exc.code}: {exc.reason}")
    except urllib.error.URLError as exc:
        print(f"    URLError: {exc.reason}")
    except Exception as exc:  # noqa: BLE001
        print(f"    Unexpected error: {exc!r}")


opener = _build_opener()
print("Seeding cookies from nseindia.com homepage...")
_seed_cookies(opener)

print("\nTrying candidate Bhavcopy URLs across the last 5 weekdays:\n")
for day in _last_n_weekdays(5):
    print(f"Date: {day.isoformat()} ({day.strftime('%A')})")
    for label, url in _candidate_urls(day):
        _try_url(opener, label, url)
    print()

print(
    "Review the output above: which URL pattern(s) returned a real zip with "
    "OHLC columns, and what were the exact column names/order? That real "
    "shape is what app/services/bhavcopy/parser.py should be built against "
    "-- not this script's guessed patterns."
)
