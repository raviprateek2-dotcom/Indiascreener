"""Shared, lossless EOD record validation for ingest, validate and publish."""
from __future__ import annotations

import re
from datetime import date, datetime
from decimal import Decimal
from typing import Any

from common import NSE_BHAVCOPY_SOURCE, to_decimal

EQUITY_SERIES = frozenset({"EQ", "BE", "BZ", "SM"})
MAX_QUANTITY = 2**63 - 1
ISIN_PATTERN = re.compile(r"[A-Z]{2}[A-Z0-9]{9}[0-9]")


def normalize_archive_date(raw: str) -> str:
    """Accept the ISO UDiFF date or the documented legacy DD-MMM-YYYY date."""
    try:
        parsed = date.fromisoformat(raw)
        if parsed.isoformat() != raw:
            raise ValueError("Noncanonical date")
        return raw
    except ValueError:
        if not re.fullmatch(r"\d{2}-[A-Za-z]{3}-\d{4}", raw):
            raise ValueError("Invalid exchange observation date") from None
        return datetime.strptime(raw, "%d-%b-%Y").date().isoformat()


def price(value: Any, field: str) -> Decimal:
    result = to_decimal(value, field)
    if not (0 < result < Decimal("1000000000000")) or result != result.quantize(Decimal("0.01")):
        raise ValueError(f"{field}: invalid or unrepresentable price")
    return result


def quantity(value: Any, field: str) -> int:
    result = to_decimal(value, field)
    if not (0 <= result <= MAX_QUANTITY) or result != result.to_integral_value():
        raise ValueError(f"{field}: expected nonnegative integer within BIGINT range")
    return int(result)


def validate_record(record: Any, expected_date: str, source: str) -> str:
    if not isinstance(record, dict):
        raise ValueError("Expected an EOD record object")
    symbol = record.get("symbol")
    if not isinstance(symbol, str) or not re.fullmatch(r"[A-Z0-9._&-]{1,30}", symbol):
        raise ValueError("Invalid canonical exchange symbol")
    if record.get("series") not in EQUITY_SERIES:
        raise ValueError(f"{symbol}: missing or unsupported equity series")
    isin = record.get("isin")
    if (source == NSE_BHAVCOPY_SOURCE or isin) and (
        not isinstance(isin, str) or not ISIN_PATTERN.fullmatch(isin)
    ):
        raise ValueError(f"{symbol}: missing or malformed ISIN")
    if record.get("trade_date") != expected_date or record.get("as_of") != expected_date:
        raise ValueError(f"{symbol}: observation date does not match the requested session")
    if record.get("source") != source:
        raise ValueError(f"{symbol}: source does not match the archive")
    o, h, l, c, _ = (price(record.get(field), f"{symbol}.{field}")
                      for field in ("open", "high", "low", "close", "prev_close"))
    if h < max(o, c) or l > min(o, c):
        raise ValueError(f"{symbol}: inconsistent OHLC")
    volume = quantity(record.get("volume"), f"{symbol}.volume")
    delivery_qty = record.get("delivery_qty")
    if delivery_qty is not None and quantity(delivery_qty, f"{symbol}.delivery_qty") > volume:
        raise ValueError(f"{symbol}: delivery quantity exceeds traded volume")
    delivery_pct = record.get("delivery_pct")
    if delivery_pct is not None:
        pct = to_decimal(delivery_pct, f"{symbol}.delivery_pct")
        if not (0 <= pct <= 100) or pct != pct.quantize(Decimal("0.01")):
            raise ValueError(f"{symbol}: invalid or unrepresentable delivery percentage")
    return symbol


def validate_records(records: Any, expected_date: str, source: str) -> list[str]:
    if not isinstance(records, list) or not records:
        return ["No records in staging payload"]
    if not isinstance(source, str) or not source:
        return ["Missing archive source"]
    seen: set[str] = set()
    errors: list[str] = []
    for idx, record in enumerate(records):
        try:
            symbol = validate_record(record, expected_date, source)
            if symbol in seen:
                raise ValueError(f"{symbol}: ambiguous duplicate accepted-series observation")
            seen.add(symbol)
        except ValueError as exc:
            errors.append(f"Record {idx}: {exc}")
    return errors
