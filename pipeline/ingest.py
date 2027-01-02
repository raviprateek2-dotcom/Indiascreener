from __future__ import annotations

import argparse
import csv
import io
import os
import shutil
import sys
import urllib.request
import zipfile
from datetime import date
from hashlib import sha256
from pathlib import Path

from common import (
    FIXTURES_DIR,
    NSE_BHAVCOPY_SOURCE,
    RAW_DIR,
    STAGING_DIR,
    is_trading_day,
    load_holidays,
    now_ist,
    to_decimal,
    write_json,
)

from bhavcopy_contract import EQUITY_SERIES, normalize_archive_date, quantity, validate_records

MAX_ARCHIVE_BYTES = 32 * 1024 * 1024
MAX_CSV_BYTES = 64 * 1024 * 1024


def download_nse_udiff_bhavcopy(target_date: date, dest_dir: Path) -> Path:
    """Downloads NSE UDiFF Common Bhavcopy ZIP and extracts the CSV into dest_dir."""
    ymd = target_date.strftime("%Y%m%d")
    url = f"https://nsearchives.nseindia.com/content/cm/BhavCopy_NSE_CM_0_0_0_{ymd}_F_0000.csv.zip"
    req = urllib.request.Request(
        url,
        headers={
            "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36",
            "Accept": "*/*",
            "Referer": "https://www.nseindia.com/all-reports",
        },
    )
    dest_dir.mkdir(parents=True, exist_ok=True)
    zip_path = dest_dir / f"BhavCopy_NSE_CM_0_0_0_{ymd}_F_0000.csv.zip"
    with urllib.request.urlopen(req, timeout=30) as resp:
        if resp.status >= 400:
            raise RuntimeError(f"NSE Bhavcopy download failed: HTTP {resp.status}")
        raw_bytes = resp.read(MAX_ARCHIVE_BYTES + 1)
    if len(raw_bytes) > MAX_ARCHIVE_BYTES:
        raise ValueError("NSE archive exceeds bounded download limit")
    zip_path.write_bytes(raw_bytes)
    with zipfile.ZipFile(io.BytesIO(raw_bytes)) as zf:
        csv_entries = [entry for entry in zf.infolist() if not entry.is_dir() and entry.filename.lower().endswith(".csv")]
        if len(csv_entries) != 1 or csv_entries[0].file_size > MAX_CSV_BYTES:
            raise ValueError("Expected one bounded CSV in the NSE archive")
        entry = csv_entries[0]
        extracted = dest_dir / Path(entry.filename).name
        with zf.open(entry) as csv_file:
            csv_bytes = csv_file.read(MAX_CSV_BYTES + 1)
        if len(csv_bytes) > MAX_CSV_BYTES or len(csv_bytes) != entry.file_size:
            raise ValueError("Invalid or oversized extracted CSV")
        extracted.write_bytes(csv_bytes)
        return extracted


def _pick(row: dict[str, str], *keys: str) -> str:
    for k in keys:
        if k in row and row[k] is not None and str(row[k]).strip() != "":
            return str(row[k]).strip()
    return ""


def read_archive_csv(csv_path: Path) -> bytes:
    with csv_path.open("rb") as f:
        content = f.read(MAX_CSV_BYTES + 1)
    if len(content) > MAX_CSV_BYTES:
        raise ValueError("CSV exceeds bounded archive limit")
    return content


def parse_bhavcopy_csv(csv_path: Path, expected_date: str, source: str, *,
                       content: bytes | None = None) -> list[dict[str, str | None]]:
    raw = read_archive_csv(csv_path) if content is None else content
    if len(raw) > MAX_CSV_BYTES:
        raise ValueError("CSV exceeds bounded archive limit")
    records: list[dict[str, str | None]] = []
    with io.StringIO(raw.decode("utf-8-sig"), newline="") as f:
        reader = csv.DictReader(f)
        fields = set(reader.fieldnames or [])
        legacy_req = {"SYMBOL", "SERIES", "OPEN", "HIGH", "LOW", "CLOSE", "PREVCLOSE", "TOTTRDQTY", "TIMESTAMP"}
        udiff_req = {"TckrSymb", "SctySrs", "OpnPric", "HghPric", "LwPric", "ClsPric", "PrvsClsgPric", "TtlTradgVol", "TradDt"}
        if len(fields) != len(reader.fieldnames or []):
            raise ValueError("Duplicate bhavcopy CSV column names")
        if not fields or (not legacy_req.issubset(fields) and not udiff_req.issubset(fields)):
            raise ValueError(f"Corrupt bhavcopy CSV — unrecognized or missing columns in {csv_path.name}")

        for idx, row in enumerate(reader, start=2):
            if None in row or any(value is None for value in row.values()):
                raise ValueError(f"Row {idx}: inconsistent CSV column count")
            series = _pick(row, "SERIES", "SctySrs").upper()
            if not series:
                raise ValueError(f"Row {idx}: missing exchange series")
            if series not in EQUITY_SERIES:
                continue
            symbol = _pick(row, "SYMBOL", "TckrSymb").upper()
            trade_date = _pick(row, "TIMESTAMP", "TradDt")
            if not symbol or not trade_date:
                raise ValueError(f"Row {idx}: missing SYMBOL/TckrSymb or TIMESTAMP/TradDt")
            trade_date = normalize_archive_date(trade_date)
            delivery_qty = _pick(row, "DELIVERY_QTY")
            delivery_pct = _pick(row, "DELIVERY_PCT")

            records.append(
                {
                    "symbol": symbol,
                    "series": series,
                    "isin": _pick(row, "ISIN").upper(),
                    "open": str(to_decimal(_pick(row, "OPEN", "OpnPric"), f"OPEN@{symbol}")),
                    "high": str(to_decimal(_pick(row, "HIGH", "HghPric"), f"HIGH@{symbol}")),
                    "low": str(to_decimal(_pick(row, "LOW", "LwPric"), f"LOW@{symbol}")),
                    "close": str(to_decimal(_pick(row, "CLOSE", "ClsPric"), f"CLOSE@{symbol}")),
                    "prev_close": str(to_decimal(_pick(row, "PREVCLOSE", "PrvsClsgPric"), f"PREVCLOSE@{symbol}")),
                    "volume": str(quantity(_pick(row, "TOTTRDQTY", "TtlTradgVol"), f"TOTTRDQTY@{symbol}")),
                    "delivery_qty": str(quantity(delivery_qty, f"DELIVERY_QTY@{symbol}")) if delivery_qty else None,
                    "delivery_pct": str(to_decimal(delivery_pct, f"DELIVERY_PCT@{symbol}")) if delivery_pct else None,
                    "trade_date": trade_date,
                    "source": source,
                    "as_of": expected_date,
                }
            )

    errors = validate_records(records, expected_date, source)
    if errors:
        raise ValueError(errors[0])
    return records


def run_ingest(
    target_date_str: str | None = None,
    input_csv: Path | None = None,
    force: bool = False,
    live_nse: bool | None = None,
) -> int:
    target_date = date.fromisoformat(target_date_str) if target_date_str else now_ist().date()
    holidays = load_holidays()
    ok, reason = is_trading_day(target_date, holidays)

    STAGING_DIR.mkdir(parents=True, exist_ok=True)
    if not ok and not force:
        payload = {
            "status": "SKIPPED_HOLIDAY",
            "reason": reason,
            "trade_date": target_date.isoformat(),
            "records": [],
        }
        write_json(STAGING_DIR / "latest_ingest.json", payload)
        print(f"[ingest] Skipping {target_date.isoformat()}: {reason}")
        return 0

    use_live = live_nse if live_nse is not None else os.getenv("NSE_BHAVCOPY_LIVE", "0") == "1"
    raw_dir = RAW_DIR / target_date.isoformat()
    if input_csv is not None:
        raw_dir.mkdir(parents=True, exist_ok=True)
        raw_dest = raw_dir / input_csv.name
        shutil.copy2(input_csv, raw_dest)
        source = "LOCAL_BHAVCOPY_INPUT"
    elif use_live:
        raw_dest = download_nse_udiff_bhavcopy(target_date, raw_dir)
        source = NSE_BHAVCOPY_SOURCE
    else:
        src_csv = FIXTURES_DIR / "bhavcopy_sample.csv"
        raw_dir.mkdir(parents=True, exist_ok=True)
        raw_dest = raw_dir / src_csv.name
        shutil.copy2(src_csv, raw_dest)
        source = "MOCK_BHAVCOPY_FIXTURE"

    raw_content = read_archive_csv(raw_dest)
    records = parse_bhavcopy_csv(raw_dest, expected_date=target_date.isoformat(), source=source, content=raw_content)
    payload = {
        "status": "INGESTED",
        "trade_date": target_date.isoformat(),
        "source": source,
        "as_of": target_date.isoformat(),
        "raw_archive": str(raw_dest.relative_to(RAW_DIR.parent.parent)),
        "raw_sha256": sha256(raw_content).hexdigest(),
        "row_count": len(records),
        "records": records,
    }
    write_json(STAGING_DIR / "latest_ingest.json", payload)
    print(f"[ingest] Ingested {len(records)} records for {target_date.isoformat()} -> {STAGING_DIR / 'latest_ingest.json'}")
    return 0


def main() -> int:
    parser = argparse.ArgumentParser(description="Idempotent EOD Bhavcopy ingestion")
    parser.add_argument("--date", dest="trade_date", default=None, help="YYYY-MM-DD (defaults to IST today)")
    parser.add_argument("--input", dest="input_csv", type=Path, default=None, help="Path to Bhavcopy CSV")
    parser.add_argument("--force", action="store_true", help="Run even on holidays/weekends")
    parser.add_argument("--live-nse", action="store_true", help="Fetch live NSE UDiFF Bhavcopy archive")
    args = parser.parse_args()
    try:
        return run_ingest(args.trade_date, args.input_csv, args.force, args.live_nse or None)
    except Exception as exc:
        print(f"[ingest] FAILED: {exc}", file=sys.stderr)
        return 1


if __name__ == "__main__":
    raise SystemExit(main())
