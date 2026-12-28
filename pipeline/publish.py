from __future__ import annotations

import argparse
import os
import sys
import urllib.request
from datetime import date
from pathlib import Path
from typing import Any

from common import NSE_BHAVCOPY_SOURCE, STAGING_DIR, STATUS_FILE, is_trading_day, now_ist, parse_freshness_yaml, read_json, read_json_with_digest, write_json


def ping_healthcheck(ping_url: str | None) -> None:
    if not ping_url:
        return
    req = urllib.request.Request(ping_url, method="GET")
    with urllib.request.urlopen(req, timeout=10) as resp:
        if resp.status >= 400:
            raise RuntimeError(f"Healthcheck ping returned HTTP {resp.status}")


def publish_to_db(db_url: str, records: list[dict[str, Any]], trade_date: str, source: str) -> int:
    import psycopg  # type: ignore

    updated = 0
    with psycopg.connect(db_url) as conn:
        with conn.cursor() as cur:
            for r in records:
                cur.execute(
                    """
                    UPDATE companies
                    SET current_price = %s,
                        high_52w = GREATEST(high_52w, %s),
                        low_52w = LEAST(low_52w, %s),
                        market_cap = CASE
                          WHEN shares_outstanding > 0 THEN ROUND(shares_outstanding * %s::numeric, 2)
                          ELSE market_cap
                        END,
                        data_source = %s,
                        as_of = %s,
                        updated_at = CURRENT_TIMESTAMP
                    WHERE symbol = %s
                    RETURNING id
                    """,
                    (r["close"], r["high"], r["low"], r["close"], source, trade_date, r["symbol"]),
                )
                row = cur.fetchone()
                if not row:
                    continue
                comp_id = row[0]
                cur.execute(
                    """
                    INSERT INTO price_history (
                      company_id, date, open, high, low, close, volume, delivery_volume, delivery_percentage, source, as_of
                    )
                    VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
                    ON CONFLICT (company_id, date) DO UPDATE SET
                      open = EXCLUDED.open,
                      close = EXCLUDED.close,
                      high = EXCLUDED.high,
                      low = EXCLUDED.low,
                      volume = EXCLUDED.volume,
                      delivery_volume = EXCLUDED.delivery_volume,
                      delivery_percentage = EXCLUDED.delivery_percentage,
                      source = EXCLUDED.source,
                      as_of = EXCLUDED.as_of
                    """,
                    (
                        comp_id,
                        trade_date,
                        r["open"],
                        r["high"],
                        r["low"],
                        r["close"],
                        r["volume"],
                        r["delivery_qty"],
                        r["delivery_pct"],
                        source,
                        trade_date,
                    ),
                )
                updated += 1

            if updated == 0:
                raise ValueError("No staged symbols matched the company universe.")

            cur.execute(
                """
                INSERT INTO dataset_freshness (dataset_key, source, as_of, last_updated, status, row_count)
                VALUES ('prices', %s, %s, CURRENT_TIMESTAMP, 'FRESH', %s)
                ON CONFLICT (dataset_key) DO UPDATE SET
                  source = EXCLUDED.source,
                  as_of = EXCLUDED.as_of,
                  last_updated = CURRENT_TIMESTAMP,
                  status = 'FRESH',
                  row_count = EXCLUDED.row_count
                """,
                (source, trade_date, updated),
            )
            cur.execute(
                """
                INSERT INTO ingestion_runs (run_date, stage, status, source, row_count, message)
                VALUES (%s, 'PUBLISH', 'SUCCESS', %s, %s, 'Published validated EOD Bhavcopy')
                """,
                (trade_date, source, updated),
            )
            cur.execute("REFRESH MATERIALIZED VIEW CONCURRENTLY mv_company_ttm_ratios")
        conn.commit()
    return updated


def build_status_json(trade_date: str, row_count: int, source: str) -> dict[str, Any]:
    freshness = parse_freshness_yaml()
    now_iso = now_ist().isoformat()
    existing = read_json(STATUS_FILE) if STATUS_FILE.exists() else {"datasets": {}}
    datasets = existing.get("datasets", {})
    configured = freshness.get("datasets") or {}
    datasets["prices"] = {
        "source": source,
        "as_of": trade_date,
        "last_updated": now_iso,
        "status": "FRESH",
        "row_count": row_count,
        "cadence": configured.get("prices", {}).get("cadence", "daily"),
    }
    all_fresh = all(datasets.get(key, {}).get("status") == "FRESH" for key in configured)
    return {
        "generated_at": now_iso,
        "overall_status": "FRESH" if all_fresh else "DELAYED",
        "datasets": datasets,
    }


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
        db_url = os.getenv("DB_URL") or os.getenv("DATABASE_URL")
        if not db_url:
            print("[publish] BLOCKED: database connection is required.", file=sys.stderr)
            return 1
        updated = publish_to_db(db_url, records, trade_date, source)

        status_doc = build_status_json(trade_date, updated, source)
        write_json(STATUS_FILE, status_doc)
        ping_healthcheck(os.getenv("HEALTHCHECK_PING_URL"))
        print(f"[publish] Published {updated} records (as_of={trade_date}) and wrote {STATUS_FILE}")
        return 0
    except Exception as exc:
        print(f"[publish] FAILED: {exc}", file=sys.stderr)
        return 1


if __name__ == "__main__":
    raise SystemExit(main())
