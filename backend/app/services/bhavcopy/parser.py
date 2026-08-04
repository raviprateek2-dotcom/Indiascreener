"""
Parses NSE's Bhavcopy zip into {symbol: {open, high, low, close, volume}}
for real equity rows only.

Real column layout confirmed via scripts/verify_bhavcopy_followup.py
against a live file (2026-07-31's Bhavcopy):

    TradDt,BizDt,Sgmt,Src,FinInstrmTp,FinInstrmId,ISIN,TckrSymb,SctySrs,
    XpryDt,FininstrmActlXpryDt,StrkPric,OptnTp,FinInstrmNm,OpnPric,
    HghPric,LwPric,ClsPric,LastPric,PrvsClsgPric,UndrlygPric,SttlmPric,
    OpnIntrst,ChngInOpnIntrst,TtlTradgVol,TtlTrfVal,TtlNbOfTxsExctd,
    SsnId,NewBrdLotQty,Rmks,Rsvd1,Rsvd2,Rsvd3,Rsvd4

`FinInstrmTp` is always "STK" in this file regardless of instrument
(bonds included) -- not a useful filter. `SctySrs == "EQ"` is what
actually isolates ordinary equity shares from the ~55 other series codes
present (bonds, SGBs, preference shares, etc.) -- confirmed against the
real file: 2409 of 3440 rows were EQ, and all 100 of this project's
seeded NIFTY100 members were found among them under `TckrSymb`, matching
`core.companies.symbol` with no translation needed.
"""

from __future__ import annotations

import csv
import io
import logging
import zipfile

logger = logging.getLogger("bhavcopy")

_EQUITY_SERIES = "EQ"


class BhavcopyParseError(Exception):
    pass


def parse_bhavcopy_ohlc(raw_zip_bytes: bytes) -> dict[str, dict[str, float | int]]:
    try:
        with zipfile.ZipFile(io.BytesIO(raw_zip_bytes)) as zf:
            names = zf.namelist()
            if not names:
                raise BhavcopyParseError("zip archive is empty")
            with zf.open(names[0]) as f:
                text = f.read().decode("utf-8", errors="replace")
    except zipfile.BadZipFile as exc:
        raise BhavcopyParseError(f"not a valid zip file: {exc}") from exc

    reader = csv.DictReader(io.StringIO(text))
    if (
        reader.fieldnames is None
        or "SctySrs" not in reader.fieldnames
        or "TckrSymb" not in reader.fieldnames
    ):
        raise BhavcopyParseError(f"unexpected column layout: {reader.fieldnames}")

    result: dict[str, dict[str, float | int]] = {}
    for row in reader:
        if row.get("SctySrs") != _EQUITY_SERIES:
            continue
        symbol = row.get("TckrSymb", "").strip()
        if not symbol:
            continue
        if symbol in result:
            # Shouldn't happen for a single EQ series per symbol per day,
            # but don't silently let a duplicate overwrite without a
            # trace if it ever does.
            logger.warning("duplicate EQ row for %s in Bhavcopy, keeping the last one seen", symbol)
        try:
            result[symbol] = {
                "open": float(row["OpnPric"]),
                "high": float(row["HghPric"]),
                "low": float(row["LwPric"]),
                "close": float(row["ClsPric"]),
                "volume": int(float(row["TtlTradgVol"])),
            }
        except (KeyError, ValueError) as exc:
            logger.warning("skipping unparseable Bhavcopy row for %s: %s", symbol, exc)
            continue

    return result
