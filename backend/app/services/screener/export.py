"""
CSV/Excel export of screener results. Columns are fixed and driven by
app/services/screener/metrics.py's METRICS registry (plus symbol/name/
sector/industry) — the same allowlist the query evaluator itself is
bounded by, so export can never surface a field that wasn't already a
sanctioned, populated snapshot field. No field selection from the
request is honored beyond which *rows* matched the query.
"""

from __future__ import annotations

import csv
import io

from app.services.screener.metrics import METRICS

_LEAD_COLUMNS: list[tuple[str, str]] = [
    ("symbol", "Symbol"),
    ("name", "Name"),
    ("sector", "Sector"),
    ("industry", "Industry"),
]

# Fixed column order: lead columns, then every registered metric in
# METRICS's own declared order (fundamentals, valuation, technical,
# shareholding) — stable across requests, not dependent on dict
# iteration of a particular result row.
_COLUMNS: list[tuple[str, str]] = _LEAD_COLUMNS + [
    (metric_def.snapshot_field, metric_def.display_name) for metric_def in METRICS.values()
]


def build_csv_bytes(rows: list[dict]) -> bytes:
    buffer = io.StringIO()
    writer = csv.writer(buffer)
    writer.writerow(header for _, header in _COLUMNS)
    for row in rows:
        writer.writerow("" if row.get(field) is None else row.get(field) for field, _ in _COLUMNS)
    return buffer.getvalue().encode("utf-8")


def build_xlsx_bytes(rows: list[dict]) -> bytes:
    from openpyxl import Workbook  # imported lazily -- only needed for xlsx export

    wb = Workbook()
    ws = wb.active
    # A freshly constructed Workbook always has an active sheet, but the
    # stubs type it Optional because a loaded one may not. Asserting is
    # honest; reaching through with `# type: ignore` would hide a real
    # None if this ever moved to load_workbook.
    if ws is None:  # pragma: no cover -- unreachable for a new Workbook
        raise RuntimeError("new Workbook unexpectedly has no active sheet")
    ws.title = "Screener Results"
    ws.append([header for _, header in _COLUMNS])
    for row in rows:
        ws.append([row.get(field) for field, _ in _COLUMNS])

    buffer = io.BytesIO()
    wb.save(buffer)
    return buffer.getvalue()
