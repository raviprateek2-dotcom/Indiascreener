from __future__ import annotations

import argparse
import sys
from datetime import date, datetime
from pathlib import Path
from typing import Any

from common import STATUS_FILE, is_trading_day, load_holidays, now_ist, parse_freshness_yaml, read_json


def check_dataset_freshness(
    status_doc: dict[str, Any],
    freshness_cfg: dict[str, Any],
    ref_time: datetime | None = None,
) -> tuple[bool, list[dict[str, str]]]:
    now = ref_time or now_ist()
    holidays = load_holidays()
    today_ok, _ = is_trading_day(now.date(), holidays)
    datasets_cfg = freshness_cfg.get("datasets") or {}
    datasets_status = status_doc.get("datasets") or {}

    stale: list[dict[str, str]] = []
    for key, cfg in datasets_cfg.items():
        if cfg.get("trading_days_only") and not today_ok:
            continue
        entry = datasets_status.get(key)
        if not entry or not entry.get("last_updated"):
            stale.append({"dataset": key, "reason": "Missing freshness entry"})
            continue

        last_dt = datetime.fromisoformat(str(entry["last_updated"]))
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
    parser.add_argument("--status-file", type=Path, default=STATUS_FILE)
    args = parser.parse_args()

    try:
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
        print(f"[freshness] FAILED: {exc}", file=sys.stderr)
        return 1


if __name__ == "__main__":
    raise SystemExit(main())
