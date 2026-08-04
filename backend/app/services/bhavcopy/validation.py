"""
Sanity-bound validation for Bhavcopy-sourced OHLC, same philosophy as
app/services/indianapi/validation.py: anomalies get written to
ops.data_quality_flags for review, the row still gets written to
market_data.price_history -- the point is visibility, not silent
rejection or a dropped company.

The one check specific to this module: Bhavcopy's own close (`ClsPric`)
is compared against the close IndianAPI already wrote for that same
symbol+date. They're two independent sources for a value that should be
the same real number -- a large disagreement is a real signal something
is wrong (symbol mismatch, a corporate action one source hasn't caught
up on yet, bad data), worth a human look, even though only open/high/low
actually get written from this source (CLAUDE.md's amended rule: Bhavcopy
must never overwrite IndianAPI's close).
"""

from __future__ import annotations

from typing import Any

# A looser bound than indianapi/validation.py's day-over-day move check --
# this isn't "did the price move a lot", it's "do two sources describing
# the same trading day roughly agree with each other". Real-world
# rounding/timing differences between sources are expected to be small.
MAX_CLOSE_DISAGREEMENT_PCT = 2.0


def check_ohlc_row(
    open_: float | None,
    high: float | None,
    low: float | None,
    bhav_close: float | None,
    our_close: float | None,
) -> list[dict[str, Any]]:
    flags: list[dict[str, Any]] = []

    # Written as explicit `is None` checks rather than `None in (...)`:
    # only the former narrows the types for the comparisons below, and
    # those comparisons are the whole point of this function.
    if open_ is None or high is None or low is None:
        flags.append(
            {
                "field": "open/high/low",
                "issue": "missing OHLC value from Bhavcopy",
                "raw_value": None,
            }
        )
        return flags

    if low > high:
        flags.append(
            {
                "field": "low/high",
                "issue": f"low ({low}) > high ({high})",
                "raw_value": f"{low}/{high}",
            }
        )
    elif not (low <= open_ <= high):
        flags.append(
            {
                "field": "open",
                "issue": f"open ({open_}) outside [low={low}, high={high}]",
                "raw_value": str(open_),
            }
        )

    if bhav_close is not None and low is not None and high is not None and low <= high:
        if not (low <= bhav_close <= high):
            flags.append(
                {
                    "field": "close",
                    "issue": f"Bhavcopy close ({bhav_close}) outside [low={low}, high={high}]",
                    "raw_value": str(bhav_close),
                }
            )

    if bhav_close is not None and our_close is not None and our_close > 0:
        pct_diff = abs(bhav_close - our_close) / our_close * 100
        if pct_diff > MAX_CLOSE_DISAGREEMENT_PCT:
            flags.append(
                {
                    "field": "close",
                    "issue": (
                        f"Bhavcopy close ({bhav_close}) differs from IndianAPI close "
                        f"({our_close}) by {pct_diff:.2f}%, exceeds {MAX_CLOSE_DISAGREEMENT_PCT}% "
                        "tolerance -- possible symbol mismatch or data issue, needs review. "
                        "IndianAPI's close is kept as-is; only open/high/low are written."
                    ),
                    "raw_value": str(bhav_close),
                }
            )

    return flags
