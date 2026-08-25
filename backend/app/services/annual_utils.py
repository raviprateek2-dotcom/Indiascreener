"""
fundamentals.annual deduplication and canonical resolution utility.
Resolves duplicate fiscal year formats (canonical 'YYYY-YYYY' vs legacy 'FY##').
"""

from __future__ import annotations

import datetime as dt
from typing import Any

from app.models.fundamentals import Annual


def _normalize_period_key(r: Annual) -> Any:
    if r.reported_date:
        return r.reported_date
    fy = (r.fiscal_year or "").strip()
    if "-" in fy:
        parts = fy.split("-")
        try:
            return int(parts[-1])
        except ValueError:
            pass
    if fy.upper().startswith("FY"):
        suffix = fy[2:].strip()
        try:
            num = int(suffix)
            return num if num > 1900 else 2000 + num
        except ValueError:
            pass
    return fy


def dedup_annual_rows(rows: list[Annual]) -> list[Annual]:
    """Deduplicates Annual records by reported_date / period.

    When both a canonical YYYY-YYYY format (from official filings) and a legacy FY## format exist
    for the same period, the canonical YYYY-YYYY format takes precedence.
    Returns chronologically sorted list of Annual objects (oldest to newest).
    """
    by_date: dict[Any, Annual] = {}
    for r in rows:
        key = _normalize_period_key(r)
        if key not in by_date:
            by_date[key] = r
        else:
            # Prefer '-' in fiscal_year (YYYY-YYYY format) over legacy 'FY##'
            if "-" in (r.fiscal_year or "") and "-" not in (by_date[key].fiscal_year or ""):
                by_date[key] = r
    return sorted(by_date.values(), key=lambda a: a.reported_date or dt.date.min)
