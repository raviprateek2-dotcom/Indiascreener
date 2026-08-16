"""
Price series for the company detail chart -- BUILD_PLAN.md Prompt 5.

**The central honesty constraint of this module.** Historical rows carry
close only: IndianAPI has no OHLC source anywhere (confirmed by real
inspection, see docs/PROMPT3_DATA_DICTIONARY.md), and NSE Bhavcopy --
the one narrow exception CLAUDE.md permits, purely to source
open/high/low -- is ingested forward-only. It is never backfilled,
because IndianAPI's close is split/bonus-adjusted while Bhavcopy's raw
daily prices are not, and mixing those across historical dates would mix
price scales.

So a symbol's series is genuinely two-part: a long close-only tail, then
a recent window where true candles exist. Three ways to serve that, and
only one is defensible:

1. Synthesise candles from close (open = high = low = close). Produces
   fabricated market data that looks real. Violates BUILD_PLAN's
   "don't fake it" rule outright, and would corrupt Prompt 4's
   candlestick pattern detection visually. Not done.
2. Serve only the OHLC window, discarding years of real close data.
   Honest but wasteful.
3. Serve every row, flagging per-row whether true OHLC is present, and
   let the client draw candles where it is and a close line where it
   isn't. Chosen -- the visual difference then communicates the data
   difference, rather than hiding it.

`has_ohlc` is that per-row flag. It is computed from the data, never
from a date cutoff, so it stays correct if backfill policy ever changes.
"""

from __future__ import annotations

import datetime as dt

from sqlalchemy.orm import Session

from app.models.core import Company
from app.models.market_data import CorporateAction, PriceHistory, TechnicalIndicators

# Ranges the UI offers. `max` deliberately has no bound rather than a
# large number of days -- "everything we hold" is a different statement
# from "the last N years", and only the former is honest about a company
# whose history is shorter than the window.
RANGE_DAYS: dict[str, int | None] = {
    "1m": 30,
    "6m": 182,
    "1y": 365,
    "5y": 1826,
    "max": None,
}
DEFAULT_RANGE = "1y"


class UnknownRangeError(ValueError):
    """Raised for a range key outside RANGE_DAYS."""


def _start_date(range_key: str, today: dt.date) -> dt.date | None:
    if range_key not in RANGE_DAYS:
        raise UnknownRangeError(
            f"Unknown range {range_key!r}; expected one of {sorted(RANGE_DAYS)}"
        )
    days = RANGE_DAYS[range_key]
    return None if days is None else today - dt.timedelta(days=days)


def _has_true_ohlc(row: PriceHistory) -> bool:
    """
    All three of open/high/low present. Partial OHLC is treated as
    absent: a candle body drawn from a high with no low is not a candle,
    it's a guess. Close is excluded from the check deliberately -- it
    comes from a different source and is present on effectively every
    row.
    """
    return row.open is not None and row.high is not None and row.low is not None


def _price_row(row: PriceHistory) -> dict:
    has_ohlc = _has_true_ohlc(row)
    return {
        "date": row.date.isoformat(),
        # Nulls are preserved as nulls, never coerced to the close --
        # the client needs to see absence to render it as absence.
        "open": float(row.open) if row.open is not None else None,
        "high": float(row.high) if row.high is not None else None,
        "low": float(row.low) if row.low is not None else None,
        "close": float(row.close) if row.close is not None else None,
        "volume": int(row.volume) if row.volume is not None else None,
        "has_ohlc": has_ohlc,
    }


def _indicator_row(row: TechnicalIndicators) -> dict:
    return {
        "date": row.date.isoformat(),
        "sma_50": float(row.sma_50) if row.sma_50 is not None else None,
        "sma_200": float(row.sma_200) if row.sma_200 is not None else None,
        "rsi_14": float(row.rsi_14) if row.rsi_14 is not None else None,
        "macd": float(row.macd) if row.macd is not None else None,
        "macd_signal": float(row.macd_signal) if row.macd_signal is not None else None,
        "ema_20": float(row.ema_20) if row.ema_20 is not None else None,
        "ema_50": float(row.ema_50) if row.ema_50 is not None else None,
        "ema_200": float(row.ema_200) if row.ema_200 is not None else None,
        "bollinger_pct_b": float(row.bollinger_pct_b) if row.bollinger_pct_b is not None else None,
        "obv": float(row.obv) if row.obv is not None else None,
        "volatility_20d": float(row.volatility_20d) if row.volatility_20d is not None else None,
        "volume_ratio": float(row.volume_ratio) if row.volume_ratio is not None else None,
    }


def build_price_series(
    db: Session,
    symbol: str,
    range_key: str = DEFAULT_RANGE,
    today: dt.date | None = None,
) -> dict | None:
    """
    Chronologically ascending price rows, matching technical indicators,
    and the corporate actions falling inside the same window (for chart
    markers). Returns None for an unknown symbol, mirroring
    company_detail.build_company_detail's contract so the router handles
    both the same way.

    `today` is injectable so tests pin a date rather than depending on
    when the suite happens to run.

    The existence check is a single indexed lookup on purpose: routing a
    404 through build_company_detail would run all eight of its section
    queries just to learn whether one row exists.
    """
    if db.query(Company.symbol).filter(Company.symbol == symbol).first() is None:
        return None

    today = today or dt.date.today()
    start = _start_date(range_key, today)

    price_query = db.query(PriceHistory).filter(PriceHistory.symbol == symbol)
    indicator_query = db.query(TechnicalIndicators).filter(TechnicalIndicators.symbol == symbol)
    action_query = db.query(CorporateAction).filter(CorporateAction.symbol == symbol)

    if start is not None:
        price_query = price_query.filter(PriceHistory.date >= start)
        indicator_query = indicator_query.filter(TechnicalIndicators.date >= start)
        action_query = action_query.filter(CorporateAction.action_date >= start)

    price_rows = price_query.order_by(PriceHistory.date.asc()).all()
    indicator_rows = indicator_query.order_by(TechnicalIndicators.date.asc()).all()
    action_rows = action_query.order_by(CorporateAction.action_date.asc()).all()

    prices = [_price_row(r) for r in price_rows]
    ohlc_count = sum(1 for p in prices if p["has_ohlc"])

    # The earliest date with true OHLC, so the client can label where
    # candles begin instead of leaving the reader to infer why the chart
    # changes shape partway along.
    ohlc_from = next((p["date"] for p in prices if p["has_ohlc"]), None)

    return {
        "symbol": symbol,
        "range": range_key,
        "prices": prices,
        "indicators": [_indicator_row(r) for r in indicator_rows],
        "corporate_actions": [
            {
                "action_date": r.action_date.isoformat(),
                "type": r.type,
                "ratio_or_amount": r.ratio_or_amount,
            }
            for r in action_rows
        ],
        "points": len(prices),
        "ohlc_points": ohlc_count,
        "ohlc_from": ohlc_from,
        # Stated as data, not left for the client to work out, so every
        # consumer explains the gap the same way.
        "ohlc_complete": ohlc_count == len(prices) and len(prices) > 0,
    }
