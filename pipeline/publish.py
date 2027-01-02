from __future__ import annotations

import argparse
import json
import os
import sys
import urllib.request
from dataclasses import dataclass
from datetime import date
from hashlib import sha256
from pathlib import Path
from typing import Any

from common import NSE_BHAVCOPY_SOURCE, RAW_DIR, ROOT_DIR, STAGING_DIR, STATUS_FILE, is_trading_day, now_ist, previous_trading_day, parse_freshness_yaml, read_json, read_json_with_digest, write_json
from bhavcopy_contract import validate_records
from ingest import parse_bhavcopy_csv, read_archive_csv
from validate import validate_staging
from check_freshness import check_dataset_freshness
from freshness_store import read_status_registry
from runtime_role import require_runtime_role


def ping_healthcheck(ping_url: str | None) -> None:
    if not ping_url:
        return
    req = urllib.request.Request(ping_url, method="GET")
    with urllib.request.urlopen(req, timeout=10) as resp:
        if resp.status >= 400:
            raise RuntimeError(f"Healthcheck ping returned HTTP {resp.status}")


@dataclass(frozen=True)
class PublishResult:
    written: int
    expected: int
    archive_rows: int
    newer_master_count: int
    coverage_complete: bool
    registry_advanced: bool


# Input is validated against one archive before PostgreSQL sees numeric fields.
# Use set operations instead of two database round trips for each company.
_RECORDSET = """
jsonb_to_recordset(%s::jsonb) AS input(
    symbol text, isin text, open numeric, high numeric, low numeric,
    close numeric, volume bigint, delivery_qty bigint, delivery_pct numeric
)
"""


def publish_to_db(db_url: str, records: list[dict[str, Any]], trade_date: str, source: str,
                  archive_sha256: str | None = None) -> PublishResult:
    import psycopg  # type: ignore

    with psycopg.connect(db_url, connect_timeout=5, client_encoding="UTF8") as conn:
        with conn.cursor() as cur:
            cur.execute("SET LOCAL statement_timeout = '5000ms'")
            require_runtime_role(cur, "indiscreener_maintenance")
            # A direct invocation must also fail closed, even if the CLI was bypassed.
            session = date.fromisoformat(trade_date)
            today = now_ist().date()
            if session.isoformat() != trade_date or session > today or not is_trading_day(session)[0]:
                raise ValueError("Expected a non-future trading session")
            if source != NSE_BHAVCOPY_SOURCE:
                raise ValueError("Expected a verified NSE archive source")
            errors = validate_records(records, trade_date, source)
            if errors:
                raise ValueError(errors[0])
            latest_session = today if is_trading_day(today)[0] else previous_trading_day(today)
            encoded = json.dumps(records)
            cur.execute("SET LOCAL statement_timeout = '60000ms'")
            cur.execute("SET LOCAL lock_timeout = '5000ms'")

            cur.execute("SELECT count(*) FROM companies")
            expected = int(cur.fetchone()[0])
            # Lock the exact current security identities in stable order. Old symbols
            # with a different ISIN are not silently matched to a new issuer.
            cur.execute(
                f"""
                SELECT c.id, c.as_of > %s::date AS newer_master
                FROM companies c JOIN {_RECORDSET}
                  ON c.symbol=input.symbol AND c.isin=input.isin
                ORDER BY c.id FOR UPDATE OF c
                """,
                (trade_date, encoded),
            )
            matches = cur.fetchall()
            ids = [int(row[0]) for row in matches]
            newer = sum(row[1] is True for row in matches)
            if not ids:
                raise ValueError("No source symbol/ISIN pairs matched the company universe.")

            cur.execute(
                f"""
                INSERT INTO price_history (
                  company_id, date, open, high, low, close, volume,
                  delivery_volume, delivery_percentage, source, as_of
                )
                SELECT c.id, %s::date, input.open, input.high, input.low, input.close,
                       input.volume, input.delivery_qty, input.delivery_pct, %s, %s::date
                FROM companies c JOIN {_RECORDSET}
                  ON c.symbol=input.symbol AND c.isin=input.isin
                WHERE c.id = ANY(%s::int[])
                ON CONFLICT (company_id, date) DO UPDATE SET
                  open=EXCLUDED.open, high=EXCLUDED.high, low=EXCLUDED.low,
                  close=EXCLUDED.close, volume=EXCLUDED.volume,
                  delivery_volume=EXCLUDED.delivery_volume,
                  delivery_percentage=EXCLUDED.delivery_percentage,
                  source=EXCLUDED.source, as_of=EXCLUDED.as_of
                """,
                (trade_date, source, trade_date, encoded, ids),
            )
            written = cur.rowcount
            if written != len(ids):
                raise RuntimeError("Price publication count differs from the locked identities")

            # Historical corrections may repair a candle but must never regress a
            # newer master observation or recalculate its market cap using an old close.
            cur.execute(
                """
                UPDATE companies AS c
                SET current_price=p.close, data_source=p.source, as_of=p.date,
                    market_cap=CASE WHEN c.shares_outstanding > 0
                      THEN ROUND(c.shares_outstanding * p.close, 2)
                      ELSE c.market_cap END,
                    updated_at=CURRENT_TIMESTAMP
                FROM price_history p
                WHERE c.id=ANY(%s::int[]) AND p.company_id=c.id AND p.date=%s::date
                  AND (c.as_of IS NULL OR c.as_of<=p.date)
                """,
                (ids, trade_date),
            )
            if cur.rowcount != len(ids) - newer:
                raise RuntimeError("Master publication count differs from eligible observations")

            # Recompute both extrema from actual stored observations relative to the
            # current master date. Peaks and troughs older than 365 days expire.
            cur.execute(
                """
                UPDATE companies c
                SET high_52w=s.h52, low_52w=s.l52
                FROM (
                  SELECT p.company_id, MAX(p.high) h52, MIN(p.low) l52
                  FROM price_history p JOIN companies m ON m.id=p.company_id
                  WHERE p.company_id=ANY(%s::int[])
                    AND p.date BETWEEN m.as_of - INTERVAL '365 days' AND m.as_of
                  GROUP BY p.company_id
                ) s WHERE c.id=s.company_id
                """,
                (ids,),
            )
            coverage_complete = written == expected and newer == 0 and session == latest_session
            details = json.dumps({
                "expectedCompanies": expected,
                "matchedCompanies": len(ids),
                "writtenCompanies": written,
                "unmatchedArchiveRows": len(records) - len(ids),
                "uncoveredCompanies": expected - written,
                "newerMasterCount": newer,
                "archiveSha256": archive_sha256,
                "observedTradeDates": [trade_date],
            })
            registry_advanced = False
            if coverage_complete:
                cur.execute(
                    """
                    INSERT INTO dataset_freshness
                        (dataset_key, source, as_of, last_updated, status, row_count, details)
                    VALUES ('prices', %s, %s::date, CURRENT_TIMESTAMP, 'FRESH', %s, %s::jsonb)
                    ON CONFLICT (dataset_key) DO UPDATE SET
                      source=EXCLUDED.source, as_of=EXCLUDED.as_of, last_updated=CURRENT_TIMESTAMP,
                      status=EXCLUDED.status, row_count=EXCLUDED.row_count, details=EXCLUDED.details
                    WHERE dataset_freshness.as_of <= EXCLUDED.as_of
                    """,
                    (source, trade_date, written, details),
                )
                registry_advanced = cur.rowcount == 1
            complete = coverage_complete and registry_advanced
            cur.execute(
                """
                INSERT INTO ingestion_runs (run_date, stage, status, source, row_count, message, metadata)
                VALUES (%s::date, 'PUBLISH', %s, %s, %s, %s, %s::jsonb)
                """,
                (trade_date, "SUCCESS" if complete else "PARTIAL", source, written,
                 "Validated EOD Bhavcopy publication" if complete else
                 "Partial or historical EOD Bhavcopy publication; freshness unchanged", details),
            )
            cur.execute("SELECT public.refresh_company_ttm_ratios()")
        conn.commit()
    return PublishResult(written, expected, len(records), newer, coverage_complete, registry_advanced)


def verify_archive(payload: dict[str, Any]) -> str:
    """Bind the staged data back to the actual retained raw CSV, not a source label."""
    raw_path = payload.get("raw_archive")
    digest = payload.get("raw_sha256")
    if not isinstance(raw_path, str) or not isinstance(digest, str):
        raise ValueError("Missing raw archive evidence")
    raw = (ROOT_DIR / raw_path).resolve()
    if not raw.is_relative_to(RAW_DIR.resolve()) or not raw.is_file():
        raise ValueError("Archive is missing or outside the retained raw directory")
    content = read_archive_csv(raw)
    if sha256(content).hexdigest() != digest:
        raise ValueError("Raw archive digest differs from ingestion evidence")
    parsed = parse_bhavcopy_csv(raw, payload["trade_date"], payload["source"], content=content)
    if parsed != payload["records"]:
        raise ValueError("Staged data is inconsistent with the retained archive")
    return digest


def build_status_json(db_url: str) -> dict[str, Any]:
    status = read_status_registry(db_url, expected_role="indiscreener_maintenance")
    freshness = parse_freshness_yaml()
    ok, _ = check_dataset_freshness(status, freshness)
    status["overall_status"] = "FRESH" if ok else "DELAYED"
    for key, entry in status["datasets"].items():
        entry["cadence"] = freshness.get("datasets", {}).get(key, {}).get("cadence", "unknown")
    return status


def main() -> int:
    parser = argparse.ArgumentParser(description="Publish validated EOD data and status.json")
    parser.add_argument("--staging", type=Path, default=STAGING_DIR / "latest_ingest.json")
    parser.add_argument("--validation", type=Path, default=STAGING_DIR / "latest_validation.json")
    args = parser.parse_args()

    try:
        validation = read_json(args.validation)
        if validation.get("valid") is not True:
            print("[publish] BLOCKED: validation did not pass.", file=sys.stderr)
            return 1

        payload, staging_sha256 = read_json_with_digest(args.staging)
        if validation.get("staging_sha256") != staging_sha256:
            print("[publish] BLOCKED: validation is missing or belongs to different staging data.", file=sys.stderr)
            return 1
        status_label = payload.get("status")
        trade_date = str(payload.get("trade_date"))
        records = payload.get("records") or []
        session = date.fromisoformat(trade_date)
        if session.isoformat() != trade_date:
            raise ValueError("Expected ISO trade date (YYYY-MM-DD)")
        trading_day, reason = is_trading_day(session)

        if status_label == "SKIPPED_HOLIDAY":
            if trading_day or records:
                raise ValueError("Holiday skip must identify a known non-trading day and contain no records")
            ping_healthcheck(os.getenv("HEALTHCHECK_PING_URL"))
            print(f"[publish] Holiday skipped ({trade_date}); retaining the last published data date.")
            return 0

        if not trading_day:
            print(f"[publish] BLOCKED: non-trading session ({reason}).", file=sys.stderr)
            return 1

        source = payload.get("source")
        if status_label != "INGESTED" or source != NSE_BHAVCOPY_SOURCE or not records or any(r.get("source") != source for r in records):
            print("[publish] BLOCKED: expected staged records from the exchange download.", file=sys.stderr)
            return 1
        valid, errors = validate_staging(payload)
        if not valid:
            raise ValueError(errors[0])
        digest = verify_archive(payload)
        db_url = os.getenv("DB_URL") or os.getenv("DATABASE_URL")
        if not db_url:
            print("[publish] BLOCKED: database connection is required.", file=sys.stderr)
            return 1
        result = publish_to_db(db_url, records, trade_date, source, digest)

        status_doc = build_status_json(db_url)
        write_json(STATUS_FILE, status_doc)
        print(f"[publish] Published {result.written}/{result.expected} companies (as_of={trade_date}) and wrote {STATUS_FILE}")
        if not (result.coverage_complete and result.registry_advanced):
            print("[publish] PARTIAL: whole-universe freshness not advanced.", file=sys.stderr)
            return 1
        ping_healthcheck(os.getenv("HEALTHCHECK_PING_URL"))
        return 0
    except Exception as exc:
        print(f"[publish] FAILED: {type(exc).__name__}", file=sys.stderr)
        return 1


if __name__ == "__main__":
    raise SystemExit(main())
