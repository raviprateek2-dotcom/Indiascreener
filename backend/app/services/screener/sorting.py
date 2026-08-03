"""
Shared row-sorting helper for screener results (fundamental /run,
technical scanners, and any future caller) -- None values always sort
last regardless of direction, since a naive single sorted(...,
reverse=True) call would put them first instead when sorting
descending, which isn't what a user means by "sort descending."
"""

from __future__ import annotations

from fastapi import HTTPException, status

from app.services.screener.metrics import METRICS


def sort_results(rows: list[dict], sort_by: str, sort_dir: str) -> list[dict]:
    if sort_by not in METRICS and sort_by not in {"symbol", "name"}:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, f"Unknown sort_by metric: {sort_by!r}")
    field = METRICS[sort_by].snapshot_field if sort_by in METRICS else sort_by

    with_value = [r for r in rows if r.get(field) is not None]
    without_value = [r for r in rows if r.get(field) is None]
    with_value.sort(key=lambda r: r[field], reverse=(sort_dir == "desc"))
    return with_value + without_value
