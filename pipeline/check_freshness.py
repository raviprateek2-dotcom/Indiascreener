from __future__ import annotations

import argparse
import os
import sys
from datetime import date, datetime, time
from pathlib import Path
from typing import Any

from common import IST, STATUS_FILE, is_trading_day, load_holidays, now_ist, parse_freshness_yaml, read_json
from freshness_store import read_status_registry


def check_dataset_freshness(
    status_doc: dict[str, Any],
    freshness_cfg: dict[str, Any],
    ref_time: datetime | None = None,
) -> tuple[bool, list[dict[str, str]]]:
    now = (ref_time or now_ist()).astimezone(IST)
    holidays = load_holidays()
    today_ok, _ = is_trading_day(now.date(), holidays)
    datasets_cfg = freshness_cfg.get("datasets") or {}
    datasets_status = status_doc.get("datasets") or {}

    if not datasets_cfg:
        raise ValueError("Freshness configuration contains no datasets")
    stale: list[dict[str, str]] = []
    for key, cfg in datasets_cfg.items():
        if cfg.get("trading_days_only") and not today_ok:
            continue
        entry = datasets_status.get(key)
        if not entry or not entry.get("last_updated"):
            stale.append({"dataset": key, "reason": "Missing freshness entry"})
            continue

        if entry.get("status") != "FRESH":
            stale.append({"dataset": key, "reason": "Registry does not report FRESH"})
            continue
        last_dt = datetime.fromisoformat(str(entry["last_updated"]))
        if last_dt.tzinfo is None or last_dt > now:
            stale.append({"dataset": key, "reason": "Invalid or future publication timestamp"})
            continue
        published_date = date.fromisoformat(str(entry["as_of"]))
        if published_date > now.date():
            stale.append({"dataset": key, "reason": "Future data date"})
            continue
        expected_by = cfg.get("expected_by_ist")
        if cfg.get("trading_days_only") and expected_by and now.time() >= time.fromisoformat(str(expected_by)):
            if published_date != now.date():
                stale.append({"dataset": key, "reason": "Expected current trading session has not been published"})
                continue
        age_hours = (now - last_dt).total_seconds() / 3600.0
        max_age = float(cfg.get("max_age_hours", 28))
        if age_hours > max_age:
            stale.append(
                {
                    "dataset": key,
                    "reason": f"Age {age_hours:.1f}h exceeds threshold {max_age}h (as_of={entry.get('as_of')})",
                }
            )
    return len(stale) == 0, stale


def main() -> int:
    parser = argparse.ArgumentParser(description="Check dataset freshness against freshness.yaml")
    input_mode = parser.add_mutually_exclusive_group()
    input_mode.add_argument("--status-file", type=Path, default=STATUS_FILE)
    input_mode.add_argument("--database", action="store_true", help="Read current database registry; never fall back to a saved snapshot")
    args = parser.parse_args()

    try:
        if args.database:
            db_url = os.getenv("FRESHNESS_DATABASE_URL")
            if not db_url:
                print("[freshness] ERROR: FRESHNESS_DATABASE_URL is required", file=sys.stderr)
                return 1
            status_doc = read_status_registry(db_url)
        else:
            if not args.status_file.exists():
                print(f"[freshness] ERROR: {args.status_file} does not exist", file=sys.stderr)
                return 1
            status_doc = read_json(args.status_file)
        freshness_cfg = parse_freshness_yaml()
        ok, stale = check_dataset_freshness(status_doc, freshness_cfg)
        if not ok:
            for item in stale:
                print(f"[freshness] STALE {item['dataset']}: {item['reason']}", file=sys.stderr)
            return 1
        print("[freshness] All datasets are within freshness thresholds.")
        return 0
    except Exception as exc:
        print(f"[freshness] FAILED: {type(exc).__name__}", file=sys.stderr)
        return 1


if __name__ == "__main__":
    raise SystemExit(main())
