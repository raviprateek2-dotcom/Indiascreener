"""
Sanity-bound validation on ingested values. Anomalies get written to
ops.data_quality_flags rather than silently saved, per BUILD_PLAN.md
Prompt 3 Step 3.

A flagged row still gets written to its normal table — the point is
review, not silent rejection, since dropping a company's data entirely
because one field looked off would make screening quietly incomplete.
Each check function returns a list of flag dicts rather than writing
directly, so the bounds themselves are unit-testable without a database.
"""

from __future__ import annotations

import datetime as dt
from typing import Any

from sqlalchemy.orm import Session

from app.models.ops import DataQualityFlag

# Conservative bounds. Even a circuit-limit day on NSE rarely exceeds this
# in percentage terms; a bigger single-day move is more likely bad data
# or an unadjusted corporate action slipping through than a real price
# move (Prompt 3's headline finding says /historical_data is
# split-adjusted, but /stock's live currentPrice is a different field
# fetched at a different time and isn't covered by that finding).
MAX_PLAUSIBLE_DAILY_MOVE_PCT = 30.0
MIN_PLAUSIBLE_PRICE = 0.01


def check_price_history_row(
    close: float | None,
    prev_close: float | None,
    volume: int | None,
) -> list[dict[str, Any]]:
    flags: list[dict[str, Any]] = []

    if close is None:
        flags.append({"field": "close", "issue": "missing close price", "raw_value": None})
        return flags

    if close <= 0:
        flags.append(
            {"field": "close", "issue": f"non-positive price: {close}", "raw_value": str(close)}
        )  # noqa: E501 -- user-facing prose; wrapping fragments it for no reader benefit
    elif close < MIN_PLAUSIBLE_PRICE:
        flags.append(
            {"field": "close", "issue": f"implausibly low price: {close}", "raw_value": str(close)}
        )  # noqa: E501 -- user-facing prose; wrapping fragments it for no reader benefit

    if prev_close and prev_close > 0 and close and close > 0:
        pct_move = abs(close - prev_close) / prev_close * 100
        if pct_move > MAX_PLAUSIBLE_DAILY_MOVE_PCT:
            flags.append(
                {
                    "field": "close",
                    "issue": (
                        f"{pct_move:.1f}% move from prior close ({prev_close} -> {close}) exceeds "
                        f"{MAX_PLAUSIBLE_DAILY_MOVE_PCT}% bound — possible unadjusted corporate "
                        "action or bad data, needs review"
                    ),
                    "raw_value": str(close),
                }
            )

    if volume is not None and volume < 0:
        flags.append(
            {"field": "volume", "issue": f"negative volume: {volume}", "raw_value": str(volume)}
        )  # noqa: E501 -- user-facing prose; wrapping fragments it for no reader benefit

    return flags


def check_year_range(
    current_price: float | None,
    year_high: float | None,
    year_low: float | None,
) -> list[dict[str, Any]]:
    flags: list[dict[str, Any]] = []

    if year_high is not None and year_low is not None and year_high < year_low:
        flags.append(
            {
                "field": "yearHigh/yearLow",
                "issue": f"yearHigh ({year_high}) < yearLow ({year_low})",
                "raw_value": f"{year_high}/{year_low}",
            }
        )

    # 5% tolerance: a stock can make a fresh intraday high before a
    # cached yearHigh field catches up, so don't flag that as an error.
    if current_price is not None and year_high is not None and current_price > year_high * 1.05:
        flags.append(
            {
                "field": "currentPrice",
                "issue": f"current price {current_price} more than 5% above cached yearHigh {year_high}",  # noqa: E501 -- user-facing prose; wrapping fragments it for no reader benefit
                "raw_value": str(current_price),
            }
        )

    return flags


def write_flags(db: Session, symbol: str, date: dt.date, flags: list[dict[str, Any]]) -> None:
    if not flags:
        return
    for flag in flags:
        db.add(
            DataQualityFlag(
                symbol=symbol,
                date=date,
                field=flag["field"],
                issue=flag["issue"],
                raw_value=flag.get("raw_value"),
                reviewed=False,
            )
        )
    db.commit()
