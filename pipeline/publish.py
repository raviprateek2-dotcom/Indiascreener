from __future__ import annotations

import argparse
import os
import sys
import urllib.request
from pathlib import Path
from typing import Any

from common import STAGING_DIR, STATUS_FILE, now_ist, parse_freshness_yaml, read_json, write_json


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


def build_status_json(trade_date: str, row_count: int, status_label: str) -> dict[str, Any]:
    freshness = parse_freshness_yaml()
    now_iso = now_ist().isoformat()
    existing = read_json(STATUS_FILE) if STATUS_FILE.exists() else {"datasets": {}}
    datasets = existing.get("datasets", {})
    for key, cfg in (freshness.get("datasets") or {}).items():
        if key == "prices":
            datasets[key] = {
                "source": cfg.get("source", "NSE_BHAVCOPY"),
                "as_of": trade_date,
                "last_updated": now_iso,
                "status": "FRESH" if status_label in ("INGESTED", "SKIPPED_HOLIDAY") else "DELAYED",
                "row_count": row_count,
                "cadence": cfg.get("cadence", "daily"),
            }
        elif key not in datasets:
            datasets[key] = {
                "source": cfg.get("source", "EXCHANGE_FILINGS"),
                "as_of": trade_date,
                "last_updated": now_iso,
                "status": "FRESH",
                "row_count": 0,
                "cadence": cfg.get("cadence", "daily"),
            }
    return {
        "generated_at": now_iso,
        "overall_status": "FRESH" if all(d.get("status") == "FRESH" for d in datasets.values()) else "DELAYED",
        "datasets": datasets,
    }


def main() -> int:
    parser = argparse.ArgumentParser(description="Publish validated EOD data and status.json")
    parser.add_argument("--staging", type=Path, default=STAGING_DIR / "latest_ingest.json")
    parser.add_argument("--validation", type=Path, default=STAGING_DIR / "latest_validation.json")
    args = parser.parse_args()

    try:
        validation = read_json(args.validation)
        if not validation.get("valid"):
            print("[publish] BLOCKED: validation did not pass.", file=sys.stderr)
            return 1

        payload = read_json(args.staging)
        status_label = str(payload.get("status") or "INGESTED")
        trade_date = str(payload.get("trade_date"))
        records = payload.get("records") or []

        if status_label == "SKIPPED_HOLIDAY":
            status_doc = build_status_json(trade_date, 0, status_label)
            write_json(STATUS_FILE, status_doc)
            ping_healthcheck(os.getenv("HEALTHCHECK_PING_URL"))
            print(f"[publish] Holiday skipped ({trade_date}); status.json updated.")
            return 0

        db_url = os.getenv("DB_URL") or os.getenv("DATABASE_URL")
        updated = len(records)
        if db_url:
            updated = publish_to_db(db_url, records, trade_date, str(payload.get("source") or "NSE_BHAVCOPY"))

        status_doc = build_status_json(trade_date, updated, status_label)
        write_json(STATUS_FILE, status_doc)
        ping_healthcheck(os.getenv("HEALTHCHECK_PING_URL"))
        print(f"[publish] Published {updated} records (as_of={trade_date}) and wrote {STATUS_FILE}")
        return 0
    except Exception as exc:
        print(f"[publish] FAILED: {exc}", file=sys.stderr)
        return 1


if __name__ == "__main__":
    raise SystemExit(main())
