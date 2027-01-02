from __future__ import annotations

import csv
import json
from hashlib import sha256
from datetime import date, datetime, timedelta, timezone
from decimal import Decimal, InvalidOperation
from pathlib import Path
from typing import Any

IST = timezone(timedelta(hours=5, minutes=30))
ROOT_DIR = Path(__file__).resolve().parent.parent
FIXTURES_DIR = ROOT_DIR / "data" / "fixtures"
RAW_DIR = ROOT_DIR / "data" / "raw"
STAGING_DIR = ROOT_DIR / "data" / "staging"
STATUS_FILE = ROOT_DIR / "src" / "screener" / "client" / "status.json"
FRESHNESS_FILE = ROOT_DIR / "freshness.yaml"
NSE_BHAVCOPY_SOURCE = "NSE_BHAVCOPY"


def now_ist() -> datetime:
    return datetime.now(IST)


def to_decimal(value: Any, field: str = "value") -> Decimal:
    if value is None or str(value).strip() == "":
        raise ValueError(f"Missing required decimal field: {field}")
    try:
        result = Decimal(str(value).strip())
        if not result.is_finite():
            raise ValueError(f"Non-finite decimal for {field}")
        return result
    except (InvalidOperation, ValueError) as exc:
        raise ValueError(f"Invalid decimal for {field}: {value!r}") from exc


def load_holidays(holidays_path: Path | None = None) -> dict[str, str]:
    path = holidays_path or (FIXTURES_DIR / "holidays.csv")
    holidays: dict[str, str] = {}
    if not path.is_file():
        raise FileNotFoundError(f"Exchange holiday calendar is unavailable: {path.name}")
    with path.open("r", encoding="utf-8", newline="") as f:
        reader = csv.DictReader(f)
        if not {"date", "holiday_name"}.issubset(reader.fieldnames or []):
            raise ValueError("Exchange holiday calendar has invalid columns")
        for row in reader:
            d = (row.get("date") or "").strip()
            if not d or date.fromisoformat(d).isoformat() != d:
                raise ValueError("Exchange holiday calendar contains an invalid date")
            holidays[d] = (row.get("holiday_name") or "Exchange Holiday").strip() or "Exchange Holiday"
    if not holidays:
        raise ValueError("Exchange holiday calendar is empty")
    return holidays


def is_trading_day(target_date: date, holidays: dict[str, str] | None = None) -> tuple[bool, str]:
    if target_date.weekday() >= 5:
        return False, f"Weekend ({target_date.strftime('%A')})"
    hols = holidays if holidays is not None else load_holidays()
    iso = target_date.isoformat()
    if not any(day.startswith(f"{target_date.year:04d}-") for day in hols):
        raise ValueError(f"Exchange holiday calendar has no entries for {target_date.year}")
    if iso in hols:
        return False, f"Exchange Holiday: {hols[iso]}"
    return True, "Trading Day"


def previous_trading_day(target_date: date, holidays: dict[str, str] | None = None) -> date:
    hols = holidays if holidays is not None else load_holidays()
    cur = target_date - timedelta(days=1)
    while True:
        ok, _ = is_trading_day(cur, hols)
        if ok:
            return cur
        cur -= timedelta(days=1)


def parse_freshness_yaml(path: Path | None = None) -> dict[str, Any]:
    target = path or FRESHNESS_FILE
    text = target.read_text(encoding="utf-8")
    try:
        import yaml  # type: ignore
        return yaml.safe_load(text) or {}
    except ImportError:
        # Minimal deterministic fallback parser for freshness.yaml when PyYAML isn't installed
        result: dict[str, Any] = {"datasets": {}}
        current_ds: str | None = None
        in_datasets = False
        for raw_line in text.splitlines():
            line = raw_line.split("#", 1)[0].rstrip()
            if not line.strip():
                continue
            if line.startswith("timezone:"):
                result["timezone"] = line.split(":", 1)[1].strip()
            elif line.strip() == "datasets:":
                in_datasets = True
            elif in_datasets and raw_line.startswith("  ") and not raw_line.startswith("    ") and line.strip().endswith(":"):
                current_ds = line.strip()[:-1]
                result["datasets"][current_ds] = {}
            elif in_datasets and current_ds and raw_line.startswith("    ") and ":" in line:
                k, v = line.strip().split(":", 1)
                v_clean = v.strip().strip('"').strip("'")
                if v_clean in ("true", "false"):
                    result["datasets"][current_ds][k.strip()] = v_clean == "true"
                elif v_clean.isdigit():
                    result["datasets"][current_ds][k.strip()] = int(v_clean)
                else:
                    result["datasets"][current_ds][k.strip()] = v_clean
        return result


def read_json(path: Path) -> Any:
    return json.loads(path.read_text(encoding="utf-8"))


def read_json_with_digest(path: Path) -> tuple[Any, str]:
    content = path.read_bytes()
    return json.loads(content), sha256(content).hexdigest()


def write_json(path: Path, payload: Any) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(payload, indent=2) + "\n", encoding="utf-8")
