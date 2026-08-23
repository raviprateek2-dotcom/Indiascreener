"""
Follow-up to verify_bhavcopy.py: the first script confirmed a working
URL (nsearchives.nseindia.com's UDiFF format) and a header row, but the
one sample row it happened to print was a Sovereign Gold Bond
(SGBJUN28, SctySrs=GB) sorted first in the file -- not a real equity, so
it says nothing about whether real Nifty 100 stocks are actually present
with sane OHLC values, or what SctySrs/FinInstrmTp values actually mark
"this is a normal equity share" versus bonds/ETFs/etc.

This script re-fetches the most recent available Bhavcopy, filters to
rows for a handful of real seeded Nifty 100 symbols, and cross-checks
each one's ClsPric against what's already sitting in
market_data.price_history for that same date (ingested from IndianAPI)
-- if the two close prices genuinely agree, that's real evidence the
symbol matching and column mapping are both right, not just "the file
downloaded and parsed."

Run: docker compose exec backend env PYTHONPATH=/app python scripts/verify_bhavcopy_followup.py
"""

from __future__ import annotations

import csv
import datetime as dt
import http.cookiejar
import io
import urllib.error
import urllib.request
import zipfile

from app.db.session import SessionLocal
from app.models.core import IndexMembership
from app.models.market_data import PriceHistory

USER_AGENT = (
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
    "(KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36"
)

CHECK_SYMBOLS = ["TCS", "RELIANCE", "INFY", "HDFCBANK", "TATASTEEL"]


def _build_opener() -> urllib.request.OpenerDirector:
    jar = http.cookiejar.CookieJar()
    opener = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(jar))
    opener.addheaders = [("User-Agent", USER_AGENT)]
    return opener


def _fetch_most_recent(opener: urllib.request.OpenerDirector) -> tuple[dt.date, list[dict]] | None:
    cursor = dt.date.today()
    for _ in range(10):
        if cursor.weekday() < 5:
            url = (
                "https://nsearchives.nseindia.com/content/cm/"
                f"BhavCopy_NSE_CM_0_0_0_{cursor.strftime('%Y%m%d')}_F_0000.csv.zip"
            )
            try:
                req = urllib.request.Request(url, headers={"Referer": "https://www.nseindia.com/"})
                raw = opener.open(req, timeout=20).read()
                with zipfile.ZipFile(io.BytesIO(raw)) as zf:
                    name = zf.namelist()[0]
                    with zf.open(name) as f:
                        text = f.read().decode("utf-8", errors="replace")
                        rows = list(csv.DictReader(io.StringIO(text)))
                        print(f"Fetched {cursor.isoformat()}: {name}, {len(rows)} total rows")
                        return cursor, rows
            except (urllib.error.HTTPError, urllib.error.URLError):
                pass
        cursor -= dt.timedelta(days=1)
    return None


try:
    opener = _build_opener()
    opener.open("https://www.nseindia.com/", timeout=15).read()
except Exception as exc:  # noqa: BLE001
    print(f"(cookie-seed visit failed, continuing anyway: {exc})")

result = _fetch_most_recent(opener)
if result is None:
    print("Could not fetch any Bhavcopy in the last 10 weekdays. Stop here and investigate.")
    raise SystemExit(1)

bhav_date, rows = result

sctysrs_values = sorted({r["SctySrs"] for r in rows})
fininstrmtp_values = sorted({r["FinInstrmTp"] for r in rows})
print(f"\nDistinct SctySrs values in this file: {sctysrs_values}")
print(f"Distinct FinInstrmTp values in this file: {fininstrmtp_values}")

eq_rows = [r for r in rows if r["SctySrs"] == "EQ"]
print(f"\nRows with SctySrs == 'EQ': {len(eq_rows)} of {len(rows)} total")

by_symbol = {r["TckrSymb"]: r for r in eq_rows}

db = SessionLocal()
print(
    f"\nCross-checking {len(CHECK_SYMBOLS)} known Nifty 100 symbols against market_data.price_history ({bhav_date}):\n"
)
for symbol in CHECK_SYMBOLS:
    bhav_row = by_symbol.get(symbol)
    if bhav_row is None:
        print(f"  {symbol}: NOT FOUND in EQ rows (checked TckrSymb exact match)")
        continue

    db_row = (
        db.query(PriceHistory)
        .filter(PriceHistory.symbol == symbol, PriceHistory.date == bhav_date)
        .one_or_none()
    )
    db_close = float(db_row.close) if db_row and db_row.close is not None else None

    print(f"  {symbol}:")
    print(
        f"    Bhavcopy: open={bhav_row['OpnPric']} high={bhav_row['HghPric']} "
        f"low={bhav_row['LwPric']} close={bhav_row['ClsPric']} vol={bhav_row['TtlTradgVol']}"
    )
    print(f"    Our DB (IndianAPI-ingested) close for {bhav_date}: {db_close}")
    if db_close is not None:
        diff_pct = abs(float(bhav_row["ClsPric"]) - db_close) / db_close * 100
        print(f"    Difference: {diff_pct:.3f}%")

# Also confirm real NIFTY100 membership symbols show up in this file at
# all, beyond the 5 hand-picked ones above.
symbols_in_index = {
    s
    for (s,) in db.query(IndexMembership.symbol)
    .filter(IndexMembership.index_name == "NIFTY1000", IndexMembership.effective_to.is_(None))
    .all()
}
found_count = len(symbols_in_index & set(by_symbol))
print(
    f"\n{found_count} of {len(symbols_in_index)} current NIFTY1000 members found as EQ rows in this Bhavcopy file."
)

db.close()
