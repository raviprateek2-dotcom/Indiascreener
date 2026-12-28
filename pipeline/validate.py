from __future__ import annotations

import argparse
import sys
from datetime import date
from decimal import Decimal
from pathlib import Path
from typing import Any

from common import FIXTURES_DIR, STAGING_DIR, is_trading_day, read_json, read_json_with_digest, to_decimal, write_json

REQUIRED_RECORD_FIELDS = ("symbol", "close", "prev_close", "volume", "trade_date", "source", "as_of")


def validate_staging(
    staging_payload: dict[str, Any],
    fixture_path: Path | None = None,
    prior_row_count: int | None = None,
    observed_index_close: str | None = None,
) -> tuple[bool, list[str]]:
    errors: list[str] = []

    status = staging_payload.get("status")
    records: list[dict[str, Any]] = staging_payload.get("records") or []
    expected_date = str(staging_payload.get("trade_date") or "")
    try:
        session = date.fromisoformat(expected_date)
        if session.isoformat() != expected_date:
            raise ValueError("Expected ISO trade date (YYYY-MM-DD)")
        trading_day, reason = is_trading_day(session)
    except (OSError, ValueError) as exc:
        return False, [f"Cannot verify exchange session: {exc}"]

    if status == "SKIPPED_HOLIDAY":
        if trading_day or records:
            return False, ["Holiday skip must identify a known non-trading day and contain no records"]
        return True, []
    if status != "INGESTED" or not trading_day:
        return False, [f"Expected ingested data for a trading day ({reason})"]

    if not records:
        errors.append("No records in staging payload")
        return False, errors

    # 1. Row count within 5% of prior day (when prior_row_count provided)
    if prior_row_count and prior_row_count > 0:
        diff_ratio = abs(len(records) - prior_row_count) / prior_row_count
        if diff_ratio > 0.05:
            errors.append(
                f"Row count drift {diff_ratio:.2%} exceeds 5% threshold (current={len(records)}, prior={prior_row_count})"
            )

    # 2. Required fields non-null, trade date match, and no unexplained move > 20%
    by_symbol: dict[str, dict[str, Any]] = {}
    for idx, rec in enumerate(records):
        for field in REQUIRED_RECORD_FIELDS:
            val = rec.get(field)
            if val is None or str(val).strip() == "":
                errors.append(f"Record {idx} ({rec.get('symbol', '?')}): null/empty required field '{field}'")

        sym = str(rec.get("symbol") or "").upper()
        if sym:
            by_symbol[sym] = rec

        rec_date = str(rec.get("trade_date") or "")
        if expected_date and rec_date != expected_date:
            errors.append(f"{sym}: trade_date {rec_date} != expected {expected_date}")

        try:
            close = to_decimal(rec.get("close"), f"close@{sym}")
            prev_close = to_decimal(rec.get("prev_close"), f"prev_close@{sym}")
            if close <= 0 or prev_close <= 0:
                errors.append(f"{sym}: non-positive price close={close}, prev_close={prev_close}")
            else:
                move = abs(close - prev_close) / prev_close
                if move > Decimal("0.20") and not rec.get("corporate_action_adjusted"):
                    errors.append(f"{sym}: unexplained daily move {move:.2%} > 20% limit")
        except ValueError as exc:
            errors.append(str(exc))

    # 3. Fixture spot-checks (10 Nifty stocks, shares * price = market_cap, index close)
    fx_path = fixture_path or (FIXTURES_DIR / "nifty10_verified.json")
    if fx_path.exists():
        fixture = read_json(fx_path)
        expected_index_close = to_decimal(fixture["index"]["close"], "fixture.index.close")
        if observed_index_close is not None:
            obs = to_decimal(observed_index_close, "observed_index_close")
            if abs(obs - expected_index_close) > Decimal("0.05"):
                errors.append(f"Index close mismatch: observed={obs} vs expected={expected_index_close}")

        for stock in fixture.get("stocks", []):
            sym = stock["symbol"]
            shares_cr = to_decimal(stock["shares_outstanding_cr"], f"shares@{sym}")
            fx_close = to_decimal(stock["close"], f"fx_close@{sym}")
            fx_mcap = to_decimal(stock["market_cap_cr"], f"fx_mcap@{sym}")

            # shares * price == market_cap within 1% rounding tolerance
            computed_mcap = shares_cr * fx_close
            if fx_mcap > 0 and abs(computed_mcap - fx_mcap) / fx_mcap > Decimal("0.01"):
                errors.append(f"{sym}: shares*price ({computed_mcap:.2f}) != market_cap ({fx_mcap:.2f})")

            # If symbol is in staging, verify spot price against fixture when validating fixture date
            if sym in by_symbol and expected_date == fixture.get("as_of"):
                staged_close = to_decimal(by_symbol[sym]["close"], f"staged_close@{sym}")
                if staged_close != fx_close:
                    errors.append(f"{sym}: staged close {staged_close} != fixture close {fx_close}")

    return len(errors) == 0, errors


def main() -> int:
    parser = argparse.ArgumentParser(description="Validate staged EOD data before publishing")
    parser.add_argument("--staging", type=Path, default=STAGING_DIR / "latest_ingest.json")
    parser.add_argument("--output", type=Path, default=STAGING_DIR / "latest_validation.json")
    parser.add_argument("--prior-count", type=int, default=None)
    parser.add_argument("--index-close", type=str, default=None)
    args = parser.parse_args()

    try:
        payload, staging_sha256 = read_json_with_digest(args.staging)
        ok, errors = validate_staging(
            payload,
            prior_row_count=args.prior_count,
            observed_index_close=args.index_close,
        )
        report = {
            "valid": ok,
            "staging_sha256": staging_sha256,
            "trade_date": payload.get("trade_date"),
            "status": payload.get("status"),
            "row_count": len(payload.get("records") or []),
            "errors": errors,
        }
        write_json(args.output, report)
        if not ok:
            for err in errors:
                print(f"[validate] ERROR: {err}", file=sys.stderr)
            return 1
        print(f"[validate] PASSED ({report['status']}, rows={report['row_count']})")
        return 0
    except Exception as exc:
        print(f"[validate] FAILED: {exc}", file=sys.stderr)
        return 1


if __name__ == "__main__":
    raise SystemExit(main())
