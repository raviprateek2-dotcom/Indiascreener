from __future__ import annotations

import argparse
import sys
from datetime import date, timedelta

from common import is_trading_day, load_holidays
from ingest import run_ingest


def detect_missing_trading_days(start: date, end: date, existing_dates: set[str]) -> list[date]:
    holidays = load_holidays()
    missing: list[date] = []
    cur = start
    while cur <= end:
        ok, _ = is_trading_day(cur, holidays)
        if ok and cur.isoformat() not in existing_dates:
            missing.append(cur)
        cur += timedelta(days=1)
    return missing


def main() -> int:
    parser = argparse.ArgumentParser(description="Detect gaps and backfill trading days")
    parser.add_argument("--start", required=True, help="Start date YYYY-MM-DD")
    parser.add_argument("--end", required=True, help="End date YYYY-MM-DD")
    parser.add_argument("--dry-run", action="store_true")
    args = parser.parse_args()

    try:
        start_d = date.fromisoformat(args.start)
        end_d = date.fromisoformat(args.end)
        missing = detect_missing_trading_days(start_d, end_d, set())
        print(f"[backfill] Found {len(missing)} trading day(s) in range {start_d}..{end_d}")
        if args.dry_run:
            return 0
        for d in missing:
            rc = run_ingest(d.isoformat())
            if rc != 0:
                return rc
        return 0
    except Exception as exc:
        print(f"[backfill] FAILED: {exc}", file=sys.stderr)
        return 1


if __name__ == "__main__":
    raise SystemExit(main())
