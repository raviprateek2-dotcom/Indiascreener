"""Read-only comparison of an owner-supplied NSE archive and stored price CSV.

No SQL connection, network, credentials or correction generation. A source label
or matching candidate signature is not proof of authenticity.
"""
from __future__ import annotations

import argparse
import csv
from datetime import date
from hashlib import sha256
import io
import json
from pathlib import Path
import sys
from typing import Any

from common import NSE_BHAVCOPY_SOURCE, is_trading_day, to_decimal
from ingest import parse_bhavcopy_csv, read_archive_csv

REQUIRED = {"symbol", "isin", "date", "source", "open", "high", "low", "close",
            "volume", "delivery_volume", "delivery_percentage"}
PAIRS = (("open", "open"), ("high", "high"), ("low", "low"), ("close", "close"),
         ("volume", "volume"), ("delivery_qty", "delivery_volume"),
         ("delivery_pct", "delivery_percentage"))


def compare(archive_path: Path, stored_path: Path, session: str) -> dict[str, Any]:
    day = date.fromisoformat(session)
    if day.isoformat() != session or not is_trading_day(day)[0]:
        raise ValueError("Comparison requires a verified trading session")
    archive_bytes = read_archive_csv(archive_path)
    archive = parse_bhavcopy_csv(archive_path, session, NSE_BHAVCOPY_SOURCE, content=archive_bytes)
    by_identity = {(r["symbol"], r["isin"]): r for r in archive}
    stored_bytes = read_archive_csv(stored_path)
    rows = csv.DictReader(io.StringIO(stored_bytes.decode("utf-8-sig"), newline=""))
    if not REQUIRED.issubset(rows.fieldnames or []) or len(set(rows.fieldnames or [])) != len(rows.fieldnames or []):
        raise ValueError("Stored snapshot is missing required columns or contains duplicate headers")
    seen: set[tuple[str, str]] = set()
    results: list[dict[str, Any]] = []
    for row in rows:
        if None in row or any(value is None for value in row.values()):
            raise ValueError("Stored snapshot contains an inconsistent CSV column count")
        if row["date"] != session:
            raise ValueError("Stored snapshot includes a different session")
        key = (row["symbol"], row["isin"])
        if key in seen or not all(key):
            raise ValueError("Stored snapshot includes ambiguous or missing security identity")
        seen.add(key)
        item: dict[str, Any] = {"symbol": key[0], "isin": key[1], "stored_source": row["source"]}
        actual = by_identity.get(key)
        if row["source"] != NSE_BHAVCOPY_SOURCE:
            item["status"] = "OTHER_SOURCE_NOT_COMPARED"
        elif actual is None:
            item["status"] = "SOURCE_IDENTITY_UNMATCHED"
        else:
            differences: dict[str, Any] = {}
            unverifiable: list[str] = []
            for field, column in PAIRS:
                expected = actual[field]
                observed = row[column]
                if expected is None:
                    # An archive without delivery columns cannot certify stored delivery.
                    unverifiable.append(column)
                    continue
                if observed is None or observed.strip() == "" or to_decimal(observed, column) != to_decimal(expected, field):
                    differences[column] = {"archive": expected, "stored": observed}
            item["differences"] = differences
            item["unverifiable_fields"] = unverifiable
            item["status"] = ("VALUE_MISMATCH" if differences else
                              "CORE_MATCH_DELIVERY_UNVERIFIED" if unverifiable else "EXACT_MATCH")
        results.append(item)
    counts: dict[str, int] = {}
    for r in results:
        counts[r["status"]] = counts.get(r["status"], 0) + 1
    return {
        "trade_date": session, "archive_sha256": sha256(archive_bytes).hexdigest(),
        "stored_snapshot_sha256": sha256(stored_bytes).hexdigest(),
        "archive_rows": len(archive), "stored_rows": len(results), "status_counts": counts,
        "scope": "NSE source-labelled stored observations, exact symbol and ISIN; delivery only where supplied",
        "source_authenticity": "OWNER_SUPPLIED_ARCHIVE_REQUIRES_INDEPENDENT_VERIFICATION",
        "corrections_applied": 0, "rows": results,
    }


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--archive", required=True, type=Path)
    parser.add_argument("--stored", required=True, type=Path)
    parser.add_argument("--date", required=True)
    args = parser.parse_args()
    try:
        print(json.dumps(compare(args.archive, args.stored, args.date), indent=2))
    except (OSError, ValueError) as exc:
        print(f"Price reconciliation failed: {exc}", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
