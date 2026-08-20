"""
Technical screener preset scanners — BUILD_PLAN.md Prompt 4: "Technical
screener: preset scanners (crossovers, RSI, breakouts, volume spikes),
candlestick pattern detection (Doji, Engulfing, Hammer)".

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
evaluator.py::_evaluate_condition. This matters especially for the
candlestick scanners below: open/high/low are only populated from the
day CLAUDE.md's amended data-source rule shipped (2026-08-03) onward --
see snapshot.py's `open`/`high`/`low`/`prev_open` fields, sourced from
NSE Bhavcopy (worker.py::ingest_bhavcopy_ohlc_daily), forward-only, no
historical backfill. Older rows simply have None there, so candlestick
scanners correctly find nothing for them rather than crashing or
guessing.

The candlestick predicates below are shape-only heuristics on a single
session's OHLC (Engulfing also looks at the prior session) -- they do
NOT check trend context (e.g. a textbook Hammer is specifically defined
as appearing after a downtrend, which isn't checked here). Documented
as a real scope boundary, not silently assumed away.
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
# Doji: the body (|close-open|) is at most this fraction of the day's
# full range (high-low) -- a small, commonly-used threshold, not a
# universal standard (different sources use 5-10%).
_DOJI_BODY_TO_RANGE_MAX = 0.1
# Hammer: lower wick must be at least this many times the body, and the
# upper wick at most this many times the body -- standard shape ratios.
_HAMMER_MIN_LOWER_WICK_MULTIPLE = 2.0
_HAMMER_MAX_UPPER_WICK_MULTIPLE = 0.3


def _golden_cross(row: dict) -> bool:
    sma50, sma200 = row.get("sma_50"), row.get("sma_200")
    prev_sma50, prev_sma200 = row.get("prev_sma_50"), row.get("prev_sma_200")
    if sma50 is None or sma200 is None or prev_sma50 is None or prev_sma200 is None:
        return False
    return bool(prev_sma50 <= prev_sma200 and sma50 > sma200)


def _death_cross(row: dict) -> bool:
    sma50, sma200 = row.get("sma_50"), row.get("sma_200")
    prev_sma50, prev_sma200 = row.get("prev_sma_50"), row.get("prev_sma_200")
    if sma50 is None or sma200 is None or prev_sma50 is None or prev_sma200 is None:
        return False
    return bool(prev_sma50 >= prev_sma200 and sma50 < sma200)


def _rsi_oversold(row: dict) -> bool:
    rsi = row.get("rsi_14")
    return bool(rsi is not None and rsi < 30)


def _rsi_overbought(row: dict) -> bool:
    rsi = row.get("rsi_14")
    return bool(rsi is not None and rsi > 70)


def _volume_spike(row: dict) -> bool:
    volume, prev_volume = row.get("volume"), row.get("prev_volume")
    if not volume or not prev_volume:
        return False
    return bool(volume >= _VOLUME_SPIKE_MULTIPLE * prev_volume)


def _near_52wk_high(row: dict) -> bool:
    close, high = row.get("close"), row.get("high_52wk")
    if not close or not high:
        return False
    return bool(close >= (1 - _BREAKOUT_BAND_PCT) * high)


def _near_52wk_low(row: dict) -> bool:
    close, low = row.get("close"), row.get("low_52wk")
    if not close or not low:
        return False
    return bool(close <= (1 + _BREAKOUT_BAND_PCT) * low)


def _doji(row: dict) -> bool:
    open_, close, high, low = row.get("open"), row.get("close"), row.get("high"), row.get("low")
    if open_ is None or close is None or high is None or low is None:
        return False
    day_range = high - low
    if day_range <= 0:
        return False
    body = abs(close - open_)
    return bool(body <= _DOJI_BODY_TO_RANGE_MAX * day_range)


def _bullish_engulfing(row: dict) -> bool:
    open_, close = row.get("open"), row.get("close")
    prev_open, prev_close = row.get("prev_open"), row.get("prev_close")
    if open_ is None or close is None or prev_open is None or prev_close is None:
        return False
    yesterday_red = prev_close < prev_open
    today_green = close > open_
    todays_body_engulfs_yesterdays = open_ <= prev_close and close >= prev_open
    return bool(yesterday_red and today_green and todays_body_engulfs_yesterdays)


def _bearish_engulfing(row: dict) -> bool:
    open_, close = row.get("open"), row.get("close")
    prev_open, prev_close = row.get("prev_open"), row.get("prev_close")
    if open_ is None or close is None or prev_open is None or prev_close is None:
        return False
    yesterday_green = prev_close > prev_open
    today_red = close < open_
    todays_body_engulfs_yesterdays = open_ >= prev_close and close <= prev_open
    return bool(yesterday_green and today_red and todays_body_engulfs_yesterdays)


def _hammer(row: dict) -> bool:
    open_, close, high, low = row.get("open"), row.get("close"), row.get("high"), row.get("low")
    if open_ is None or close is None or high is None or low is None:
        return False
    body = abs(close - open_)
    if body <= 0:
        return False
    lower_wick = min(open_, close) - low
    upper_wick = high - max(open_, close)
    return bool(
        lower_wick >= _HAMMER_MIN_LOWER_WICK_MULTIPLE * body
        and upper_wick <= _HAMMER_MAX_UPPER_WICK_MULTIPLE * body
    )


def _shooting_star(row: dict) -> bool:
    open_, close, high, low = row.get("open"), row.get("close"), row.get("high"), row.get("low")
    if open_ is None or close is None or high is None or low is None:
        return False
    body = abs(close - open_)
    if body <= 0:
        return False
    upper_wick = high - max(open_, close)
    lower_wick = min(open_, close) - low
    return bool(
        upper_wick >= _HAMMER_MIN_LOWER_WICK_MULTIPLE * body
        and lower_wick <= _HAMMER_MAX_UPPER_WICK_MULTIPLE * body
    )


def _bullish_harami(row: dict) -> bool:
    open_, close = row.get("open"), row.get("close")
    prev_open, prev_close = row.get("prev_open"), row.get("prev_close")
    if open_ is None or close is None or prev_open is None or prev_close is None:
        return False
    yesterday_red = prev_close < prev_open
    today_green = close > open_
    # Today's body is inside yesterday's body
    inside_yesterday = open_ >= prev_close and close <= prev_open
    return bool(yesterday_red and today_green and inside_yesterday)


def _bearish_harami(row: dict) -> bool:
    open_, close = row.get("open"), row.get("close")
    prev_open, prev_close = row.get("prev_open"), row.get("prev_close")
    if open_ is None or close is None or prev_open is None or prev_close is None:
        return False
    yesterday_green = prev_close > prev_open
    today_red = close < open_
    # Today's body is inside yesterday's body
    inside_yesterday = open_ <= prev_close and close >= prev_open
    return bool(yesterday_green and today_red and inside_yesterday)


@dataclass(frozen=True)
class ScannerDef:
    slug: str
    name: str
    description: str
    category: str  # crossover | rsi | breakout | volume | candlestick
    predicate: Callable[[dict], bool]


SCANNERS: list[ScannerDef] = [
    ScannerDef(
        "golden-cross",
        "Golden Cross",
        (
            "The 50-day moving average has just crossed above the 200-day moving average "
            "-- a classic bullish trend-change signal."
        ),
        "crossover",
        _golden_cross,
    ),
    ScannerDef(
        "death-cross",
        "Death Cross",
        (
            "The 50-day moving average has just crossed below the 200-day moving average "
            "-- a classic bearish trend-change signal."
        ),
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
    ScannerDef(
        "doji",
        "Doji",
        (
            "Today's open and close are nearly equal relative to the day's trading range "
            "-- signals indecision."
        ),
        "candlestick",
        _doji,
    ),
    ScannerDef(
        "bullish-engulfing",
        "Bullish Engulfing",
        (
            "Today's green candle body fully engulfs yesterday's red candle body "
            "-- a potential bullish reversal."
        ),
        "candlestick",
        _bullish_engulfing,
    ),
    ScannerDef(
        "bearish-engulfing",
        "Bearish Engulfing",
        (
            "Today's red candle body fully engulfs yesterday's green candle body "
            "-- a potential bearish reversal."
        ),
        "candlestick",
        _bearish_engulfing,
    ),
    ScannerDef(
        "hammer",
        "Hammer",
        (
            "A small body near the top of the day's range with a long lower wick "
            "-- a potential bullish reversal shape."
        ),
        "candlestick",
        _hammer,
    ),
    ScannerDef(
        "shooting-star",
        "Shooting Star",
        (
            "A small body near the bottom of the day's range with a long upper wick "
            "-- a potential bearish reversal shape."
        ),
        "candlestick",
        _shooting_star,
    ),
    ScannerDef(
        "bullish-harami",
        "Bullish Harami",
        (
            "A small green candle inside the range of yesterday's large red candle "
            "-- indicates selling pressure is waning."
        ),
        "candlestick",
        _bullish_harami,
    ),
    ScannerDef(
        "bearish-harami",
        "Bearish Harami",
        (
            "A small red candle inside the range of yesterday's large green candle "
            "-- indicates buying momentum is stalling."
        ),
        "candlestick",
        _bearish_harami,
    ),
]

SCANNERS_BY_SLUG: dict[str, ScannerDef] = {s.slug: s for s in SCANNERS}
