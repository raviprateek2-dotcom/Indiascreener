from __future__ import annotations

import argparse
import csv
import shutil
import sys
from datetime import date
from pathlib import Path

from common import (
    FIXTURES_DIR,
    RAW_DIR,
    STAGING_DIR,
    is_trading_day,
    load_holidays,
    now_ist,
    to_decimal,
    write_json,
)


def parse_bhavcopy_csv(csv_path: Path, expected_date: str, source: str = "NSE_BHAVCOPY") -> list[dict[str, str]]:
    if not csv_path.exists():
        raise FileNotFoundError(f"Bhavcopy file not found: {csv_path}")

    records: list[dict[str, str]] = []
    with csv_path.open("r", encoding="utf-8", newline="") as f:
        reader = csv.DictReader(f)
        required = {"SYMBOL", "SERIES", "OPEN", "HIGH", "LOW", "CLOSE", "PREVCLOSE", "TOTTRDQTY", "TIMESTAMP"}
        if not reader.fieldnames or not required.issubset(set(reader.fieldnames)):
            missing = sorted(required - set(reader.fieldnames or []))
            raise ValueError(f"Corrupt bhavcopy CSV — missing columns: {missing}")

        for idx, row in enumerate(reader, start=2):
            series = (row.get("SERIES") or "").strip().upper()
            if series and series not in ("EQ", "BE", "BZ", "SM"):
                continue
            symbol = (row.get("SYMBOL") or "").strip().upper()
            trade_date = (row.get("TIMESTAMP") or "").strip()
            if not symbol or not trade_date:
                raise ValueError(f"Row {idx}: missing SYMBOL or TIMESTAMP")

            records.append(
                {
                    "symbol": symbol,
                    "series": series or "EQ",
                    "isin": (row.get("ISIN") or "").strip(),
                    "open": str(to_decimal(row.get("OPEN"), f"OPEN@{symbol}")),
                    "high": str(to_decimal(row.get("HIGH"), f"HIGH@{symbol}")),
                    "low": str(to_decimal(row.get("LOW"), f"LOW@{symbol}")),
                    "close": str(to_decimal(row.get("CLOSE"), f"CLOSE@{symbol}")),
                    "prev_close": str(to_decimal(row.get("PREVCLOSE"), f"PREVCLOSE@{symbol}")),
                    "volume": str(int(to_decimal(row.get("TOTTRDQTY"), f"TOTTRDQTY@{symbol}"))),
                    "delivery_qty": str(int(to_decimal(row.get("DELIVERY_QTY") or 0, f"DELIVERY_QTY@{symbol}"))),
                    "delivery_pct": str(to_decimal(row.get("DELIVERY_PCT") or 0, f"DELIVERY_PCT@{symbol}")),
                    "trade_date": trade_date,
                    "source": source,
                    "as_of": expected_date,
                }
            )

    if not records:
        raise ValueError(f"No equity records parsed from {csv_path}")
    return records


def run_ingest(target_date_str: str | None = None, input_csv: Path | None = None, force: bool = False) -> int:
    target_date = date.fromisoformat(target_date_str) if target_date_str else now_ist().date()
    holidays = load_holidays()
    ok, reason = is_trading_day(target_date, holidays)

    STAGING_DIR.mkdir(parents=True, exist_ok=True)
    if not ok and not force:
        payload = {
            "status": "SKIPPED_HOLIDAY",
            "reason": reason,
            "trade_date": target_date.isoformat(),
            "source": "NSE_BHAVCOPY",
            "as_of": target_date.isoformat(),
            "records": [],
        }
        write_json(STAGING_DIR / "latest_ingest.json", payload)
        print(f"[ingest] Skipping {target_date.isoformat()}: {reason}")
        return 0

    src_csv = input_csv or (FIXTURES_DIR / "bhavcopy_sample.csv")
    raw_dest = RAW_DIR / target_date.isoformat() / src_csv.name
    raw_dest.parent.mkdir(parents=True, exist_ok=True)
    shutil.copy2(src_csv, raw_dest)

    records = parse_bhavcopy_csv(src_csv, expected_date=target_date.isoformat())
    payload = {
        "status": "INGESTED",
        "trade_date": target_date.isoformat(),
        "source": "NSE_BHAVCOPY",
        "as_of": target_date.isoformat(),
        "raw_archive": str(raw_dest.relative_to(RAW_DIR.parent.parent)),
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
    args = parser.parse_args()
    try:
        return run_ingest(args.trade_date, args.input_csv, args.force)
    except Exception as exc:
        print(f"[ingest] FAILED: {exc}", file=sys.stderr)
        return 1


if __name__ == "__main__":
    raise SystemExit(main())
