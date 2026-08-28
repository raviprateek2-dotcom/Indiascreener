"""
One-time manual retrigger of ingest_stock_daily, run right after
reset_shareholding_history.py truncated fundamentals.shareholding_pattern
-- repopulates it with real dated quarters using the fixed parser/worker
logic (parse_stock_shareholding + the per-real-date upsert loop in
worker.py's _ingest_one_stock), instead of waiting for the next scheduled
cron run.

Goes through the real arq enqueue path (app.services.admin.retrigger_job),
same as the admin panel's "Retrigger" button -- not a direct function
call -- so it's picked up by the running worker container and logged in
ops.job_runs like any other run.

Run: docker compose exec backend env PYTHONPATH=/app python scripts/retrigger_ingest_stock_daily.py
"""

from __future__ import annotations

import asyncio

from app.services.admin import retrigger_job


async def main() -> None:
    job_id = await retrigger_job("ingest_stock_daily")
    print(f"Enqueued ingest_stock_daily, job_id={job_id}")


if __name__ == "__main__":
    asyncio.run(main())
