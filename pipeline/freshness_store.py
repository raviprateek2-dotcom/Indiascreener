"""Read the authoritative ingestion freshness registry without mutating it."""
from __future__ import annotations

from typing import Any

from common import now_ist
from runtime_role import require_runtime_role


def read_status_registry(db_url: str, *, expected_role: str = "indiscreener_watchdog") -> dict[str, Any]:
    import psycopg  # type: ignore

    with psycopg.connect(db_url, connect_timeout=5) as conn:
        with conn.cursor() as cur:
            cur.execute("SET TRANSACTION READ ONLY")
            cur.execute("SET LOCAL statement_timeout = '5000ms'")
            require_runtime_role(cur, expected_role)
            cur.execute(
                """
                SELECT dataset_key, source, as_of, last_updated, status, row_count
                FROM public.dataset_freshness
                ORDER BY dataset_key
                """
            )
            rows = cur.fetchall()

    return {
        "generated_at": now_ist().isoformat(),
        "datasets": {
            key: {
                "source": source,
                "as_of": as_of.isoformat(),
                "last_updated": last_updated.isoformat(),
                "status": status,
                "row_count": row_count,
            }
            for key, source, as_of, last_updated, status, row_count in rows
        },
    }
