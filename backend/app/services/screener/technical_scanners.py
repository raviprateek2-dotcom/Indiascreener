"""
Technical screener preset scanners — BUILD_PLAN.md Prompt 4: "Technical
screener: preset scanners (crossovers, RSI, breakouts, volume spikes)".

Deliberately NOT expressed through the fundamental screener's
Condition/QueryGroup DSL (app/services/screener/query.py) -- a crossover
is a comparison between two points in time (yesterday's sma_50 vs
sma_200, today's sma_50 vs sma_200), which the DSL's single-row
condition grammar wasn't designed to express, and stretching it to cover
that would mean giving the evaluator a second, different row shape to
handle. Instead each scanner here is a small, explicit predicate
function over the extended snapshot row (see snapshot.py's
prev_*/high_52wk/low_52wk fields) -- still no eval/exec, no dynamic
anything, same CLAUDE.md rule 3 guarantee as the fundamental screener,
just via plain Python functions instead of the DSL.

Every predicate treats missing/None inputs as "doesn't match" (never a
crash, never a false positive) -- same discipline as
evaluator.py::_evaluate_condition.
"""

from __future__ import annotations

from collections.abc import Callable
from dataclasses import dataclass

# How close price has to be to the 52-week extreme to count as "near" it.
_BREAKOUT_BAND_PCT = 0.02
# Volume must be at least this multiple of the previous session's volume
# to count as a "spike". A blunt, single-prior-day definition -- not a
# rolling average, since the snapshot only carries one prior day (see
# snapshot.py's _latest_two_per_symbol). Documented here rather than
# silently treated as a true statistical outlier detector.
_VOLUME_SPIKE_MULTIPLE = 2.0


def _golden_cross(row: dict) -> bool:
    sma50, sma200 = row.get("sma_50"), row.get("sma_200")
    prev_sma50, prev_sma200 = row.get("prev_sma_50"), row.get("prev_sma_200")
    if None in (sma50, sma200, prev_sma50, prev_sma200):
        return False
    return prev_sma50 <= prev_sma200 and sma50 > sma200


def _death_cross(row: dict) -> bool:
    sma50, sma200 = row.get("sma_50"), row.get("sma_200")
    prev_sma50, prev_sma200 = row.get("prev_sma_50"), row.get("prev_sma_200")
    if None in (sma50, sma200, prev_sma50, prev_sma200):
        return False
    return prev_sma50 >= prev_sma200 and sma50 < sma200


def _rsi_oversold(row: dict) -> bool:
    rsi = row.get("rsi_14")
    return rsi is not None and rsi < 30


def _rsi_overbought(row: dict) -> bool:
    rsi = row.get("rsi_14")
    return rsi is not None and rsi > 70


def _volume_spike(row: dict) -> bool:
    volume, prev_volume = row.get("volume"), row.get("prev_volume")
    if not volume or not prev_volume:
        return False
    return volume >= _VOLUME_SPIKE_MULTIPLE * prev_volume


def _near_52wk_high(row: dict) -> bool:
    close, high = row.get("close"), row.get("high_52wk")
    if not close or not high:
        return False
    return close >= (1 - _BREAKOUT_BAND_PCT) * high


def _near_52wk_low(row: dict) -> bool:
    close, low = row.get("close"), row.get("low_52wk")
    if not close or not low:
        return False
    return close <= (1 + _BREAKOUT_BAND_PCT) * low


@dataclass(frozen=True)
class ScannerDef:
    slug: str
    name: str
    description: str
    category: str  # crossover | rsi | breakout | volume
    predicate: Callable[[dict], bool]


SCANNERS: list[ScannerDef] = [
    ScannerDef(
        "golden-cross",
        "Golden Cross",
        "The 50-day moving average has just crossed above the 200-day moving average -- a classic bullish trend-change signal.",
        "crossover",
        _golden_cross,
    ),
    ScannerDef(
        "death-cross",
        "Death Cross",
        "The 50-day moving average has just crossed below the 200-day moving average -- a classic bearish trend-change signal.",
        "crossover",
        _death_cross,
    ),
    ScannerDef(
        "rsi-oversold",
        "RSI Oversold",
        "RSI (14) is below 30, which may indicate an oversold condition.",
        "rsi",
        _rsi_oversold,
    ),
    ScannerDef(
        "rsi-overbought",
        "RSI Overbought",
        "RSI (14) is above 70, which may indicate an overbought condition.",
        "rsi",
        _rsi_overbought,
    ),
    ScannerDef(
        "volume-spike",
        "Volume Spike",
        "Today's volume is at least 2x the previous session's volume.",
        "volume",
        _volume_spike,
    ),
    ScannerDef(
        "near-52wk-high",
        "Near 52-Week High",
        "Price is within 2% of its 52-week high.",
        "breakout",
        _near_52wk_high,
    ),
    ScannerDef(
        "near-52wk-low",
        "Near 52-Week Low",
        "Price is within 2% of its 52-week low.",
        "breakout",
        _near_52wk_low,
    ),
]

SCANNERS_BY_SLUG: dict[str, ScannerDef] = {s.slug: s for s in SCANNERS}
