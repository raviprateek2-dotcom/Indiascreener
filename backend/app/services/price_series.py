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
from typing import Any

from sqlalchemy.orm import Session

from app.models.core import Company
from app.models.market_data import (
    CorporateAction,
    DividendRecord,
    IndexHistory,
    PriceHistory,
    TechnicalIndicators,
)

# Ranges the UI offers. `max` and `all` deliberately have no bound rather
# than a large number of days -- "everything we hold" is a different
# statement from "the last N years", and only the former is honest about
# a company whose history is shorter than the window.
RANGE_DAYS: dict[str, int | None] = {
    "1w": 7,
    "1m": 30,
    "3m": 90,
    "6m": 182,
    "1y": 365,
    "3y": 1095,
    "5y": 1826,
    "max": None,
    "all": None,
}
DEFAULT_RANGE = "1y"
VALID_INTERVALS = {"1d", "1w", "1m", "auto"}


class UnknownRangeError(ValueError):
    """Raised for a range key outside RANGE_DAYS."""


class UnknownIntervalError(ValueError):
    """Raised for an interval key outside VALID_INTERVALS."""


def _start_date(range_key: str, today: dt.date) -> dt.date | None:
    range_norm = range_key.lower().strip()
    if range_norm not in RANGE_DAYS:
        raise UnknownRangeError(
            f"Unknown range {range_key!r}; expected one of {sorted(RANGE_DAYS)}"
        )
    days = RANGE_DAYS[range_norm]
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


def _aggregate_prices_and_indicators(
    prices: list[dict],
    indicators: list[dict],
    interval: str,
) -> tuple[list[dict], list[dict]]:
    """Downsamples daily prices and indicators into weekly or monthly
    buckets to keep multi-year / all-time payloads lean and responsive.

    Bucket OHLC rules:
    - date: last date in bucket
    - open: first row's open (if available, else first row's close)
    - high: maximum high (or close) in bucket
    - low: minimum low (or close) in bucket
    - close: last row's close
    - volume: sum of volume in bucket
    - has_ohlc: true if all rows in bucket have true OHLC
    """
    if not prices or interval == "1d":
        return prices, indicators

    def _bucket_key(date_str: str) -> str:
        d = dt.date.fromisoformat(date_str)
        if interval == "1w":
            # ISO year and week number
            iso_year, iso_week, _ = d.isocalendar()
            return f"{iso_year}-W{iso_week:02d}"
        if interval == "1m":
            return f"{d.year}-{d.month:02d}"
        return date_str

    # Map indicators by date for quick lookup
    indicator_by_date = {ind["date"]: ind for ind in indicators}

    agg_prices: list[dict] = []
    agg_indicators: list[dict] = []

    # Group price rows by bucket
    from itertools import groupby

    for _, group in groupby(prices, key=lambda p: _bucket_key(p["date"])):
        bucket_prices = list(group)
        if not bucket_prices:
            continue

        last_p = bucket_prices[-1]
        first_p = bucket_prices[0]

        has_all_ohlc = all(p["has_ohlc"] for p in bucket_prices)
        highs = [p["high"] for p in bucket_prices if p["high"] is not None]
        lows = [p["low"] for p in bucket_prices if p["low"] is not None]
        volumes = [p["volume"] for p in bucket_prices if p["volume"] is not None]

        agg_p = {
            "date": last_p["date"],
            "open": first_p["open"] if has_all_ohlc else None,
            "high": max(highs) if highs and has_all_ohlc else None,
            "low": min(lows) if lows and has_all_ohlc else None,
            "close": last_p["close"],
            "volume": sum(volumes) if volumes else None,
            "has_ohlc": has_all_ohlc,
        }
        agg_prices.append(agg_p)

        # Match indicator for the bucket's final date, or latest available in bucket
        for p in reversed(bucket_prices):
            if p["date"] in indicator_by_date:
                agg_indicators.append(indicator_by_date[p["date"]])
                break

    return agg_prices, agg_indicators


def build_price_series(
    db: Session,
    symbol: str,
    range_key: str = DEFAULT_RANGE,
    interval: str = "1d",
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
    """
    if db.query(Company.symbol).filter(Company.symbol == symbol).first() is None:
        return None

    range_norm = range_key.lower().strip()
    interval_norm = interval.lower().strip()
    if interval_norm not in VALID_INTERVALS:
        raise UnknownIntervalError(
            f"Unknown interval {interval!r}; expected one of {sorted(VALID_INTERVALS)}"
        )

    today = today or dt.date.today()
    start = _start_date(range_norm, today)

    price_query = db.query(PriceHistory).filter(PriceHistory.symbol == symbol)
    indicator_query = db.query(TechnicalIndicators).filter(TechnicalIndicators.symbol == symbol)
    action_query = db.query(CorporateAction).filter(CorporateAction.symbol == symbol)
    dividend_query = db.query(DividendRecord).filter(DividendRecord.symbol == symbol)

    if start is not None:
        price_query = price_query.filter(PriceHistory.date >= start)
        indicator_query = indicator_query.filter(TechnicalIndicators.date >= start)
        action_query = action_query.filter(CorporateAction.action_date >= start)
        dividend_query = dividend_query.filter(DividendRecord.ex_date >= start)

    price_rows = price_query.order_by(PriceHistory.date.asc()).all()
    indicator_rows = indicator_query.order_by(TechnicalIndicators.date.asc()).all()
    action_rows = action_query.order_by(CorporateAction.action_date.asc()).all()
    dividend_rows = dividend_query.order_by(DividendRecord.ex_date.asc()).all()

    raw_prices = [_price_row(r) for r in price_rows]
    raw_indicators = [_indicator_row(r) for r in indicator_rows]

    # Resolve automatic downsampling if interval is auto
    effective_interval = interval_norm
    if effective_interval == "auto":
        if range_norm in ("max", "all") or len(raw_prices) > 1500:
            effective_interval = "1m"
        elif range_norm in ("3y", "5y") or len(raw_prices) > 400:
            effective_interval = "1w"
        else:
            effective_interval = "1d"

    prices, indicators = _aggregate_prices_and_indicators(
        raw_prices, raw_indicators, effective_interval
    )

    ohlc_count = sum(1 for p in prices if p["has_ohlc"])
    ohlc_from = next((p["date"] for p in prices if p["has_ohlc"]), None)

    # Inception / earliest recorded history date for this symbol across all time
    earliest_row = (
        db.query(PriceHistory.date)
        .filter(PriceHistory.symbol == symbol)
        .order_by(PriceHistory.date.asc())
        .first()
    )
    history_start_date = earliest_row[0].isoformat() if earliest_row else None

    # Unified event timeline markers:
    events = []
    for d in dividend_rows:
        amt = float(d.amount_per_share) if d.amount_per_share is not None else None
        amt_str = f"₹{amt:,.1f}" if amt else ""
        events.append(
            {
                "date": d.ex_date.isoformat(),
                "type": "Dividend",
                "badge": "D",
                "title": f"Dividend {amt_str} ({d.dividend_type or 'Payout'})".strip(),
                "amount": amt,
                "color": "#10B981",
            }
        )
    for a in action_rows:
        a_type = a.type or "Corporate Action"
        badge = "S" if "split" in a_type.lower() else ("B" if "bonus" in a_type.lower() else "CA")
        events.append(
            {
                "date": a.action_date.isoformat(),
                "type": a_type,
                "badge": badge,
                "title": f"{a_type}: {a.ratio_or_amount or ''}".strip(),
                "amount": None,
                "color": "#8B5CF6" if badge == "S" else "#3B82F6",
            }
        )
    events.sort(key=lambda e: e["date"])

    # Query benchmark (NIFTY 50) for the same date window
    benchmark_query = db.query(IndexHistory).filter(
        IndexHistory.index_name.in_(["NIFTY50", "NIFTY 50"])
    )
    if start is not None:
        benchmark_query = benchmark_query.filter(IndexHistory.date >= start)
    benchmark_rows = benchmark_query.order_by(IndexHistory.date.asc()).all()

    benchmark_points = []
    if benchmark_rows:
        first_close = float(benchmark_rows[0].close) if benchmark_rows[0].close else None
        for b in benchmark_rows:
            c_val = float(b.close) if b.close is not None else None
            rebased_pct = (
                round(((c_val - first_close) / first_close) * 100, 2)
                if first_close and c_val
                else 0.0
            )
            benchmark_points.append(
                {
                    "date": b.date.isoformat(),
                    "close": c_val,
                    "rebased_pct": rebased_pct,
                }
            )

    return {
        "symbol": symbol,
        "range": range_norm,
        "interval": effective_interval,
        "history_start_date": history_start_date,
        "prices": prices,
        "indicators": indicators,
        "events": events,
        "benchmark": {
            "name": "NIFTY 50",
            "points": benchmark_points,
        },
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
        "ohlc_complete": ohlc_count == len(prices) and len(prices) > 0,
    }


def export_price_series_csv(
    db: Session,
    symbol: str,
    range_key: str = "max",
) -> str:
    """Generates standard RFC 4180 CSV for historical OHLCV and technical indicators."""
    series = build_price_series(db, symbol, range_key=range_key, interval="1d")
    if not series or not series.get("prices"):
        return "Date,Open,High,Low,Close,Volume\n"

    lines = [
        "Date,Open,High,Low,Close,Volume,SMA50,SMA200,EMA20,EMA50,EMA200,RSI14,MACD,MACD_Signal"
    ]
    ind_map = {ind["date"]: ind for ind in series.get("indicators", [])}

    for p in series["prices"]:
        d_str = p["date"]
        ind = ind_map.get(d_str, {})
        o_val = p["open"] if p["open"] is not None else ""
        h_val = p["high"] if p["high"] is not None else ""
        l_val = p["low"] if p["low"] is not None else ""
        c_val = p["close"] if p["close"] is not None else ""
        v_val = p["volume"] if p["volume"] is not None else ""

        sma50 = ind.get("sma_50") or ""
        sma200 = ind.get("sma_200") or ""
        ema20 = ind.get("ema_20") or ""
        ema50 = ind.get("ema_50") or ""
        ema200 = ind.get("ema_200") or ""
        rsi = ind.get("rsi_14") or ""
        macd = ind.get("macd") or ""
        sig = ind.get("macd_signal") or ""

        lines.append(
            f"{d_str},{o_val},{h_val},{l_val},{c_val},{v_val},{sma50},{sma200},{ema20},{ema50},{ema200},{rsi},{macd},{sig}"
        )

    return "\n".join(lines)


def build_rebased_compare_series(
    db: Session,
    symbols: list[str],
    range_key: str = "1y",
    include_benchmark: bool = True,
) -> dict:
    """
    Normalizes historical price series for multiple symbols + benchmark to 100.0 on start date.
    Allows institutional visual performance comparisons across custom time horizons.
    """
    days = RANGE_DAYS.get(range_key.lower(), 365)
    cutoff = (dt.date.today() - dt.timedelta(days=days)) if days else None

    # Fetch price history for all requested symbols
    query = db.query(PriceHistory.symbol, PriceHistory.date, PriceHistory.close)
    if cutoff:
        query = query.filter(PriceHistory.date >= cutoff)
    rows = query.filter(PriceHistory.symbol.in_(symbols)).order_by(PriceHistory.date.asc()).all()

    # Organize by symbol
    sym_series: dict[str, dict[str, float]] = {s: {} for s in symbols}
    all_dates_set: set[str] = set()

    for sym, d, close in rows:
        if close is not None and float(close) > 0:
            d_str = d.isoformat()
            sym_series[sym][d_str] = float(close)
            all_dates_set.add(d_str)

    # Benchmark: Nifty 500
    if include_benchmark:
        from app.models.market_data import IndexHistory

        b_query = db.query(IndexHistory.date, IndexHistory.close).filter(
            IndexHistory.index_name == "NIFTY500"
        )
        if cutoff:
            b_query = b_query.filter(IndexHistory.date >= cutoff)
        b_rows = b_query.order_by(IndexHistory.date.asc()).all()

        sym_series["NIFTY500"] = {}
        for d, close in b_rows:
            if close is not None and float(close) > 0:
                d_str = d.isoformat()
                sym_series["NIFTY500"][d_str] = float(close)
                all_dates_set.add(d_str)

    sorted_dates = sorted(all_dates_set)
    if not sorted_dates:
        return {"symbols": symbols, "range": range_key, "timeline": [], "returns": {}}

    # Find base values on start date
    base_values: dict[str, float] = {}
    for sym, date_map in sym_series.items():
        for d in sorted_dates:
            if d in date_map:
                base_values[sym] = date_map[d]
                break

    # Build normalized timeline
    timeline = []
    for d in sorted_dates:
        entry: dict[str, Any] = {"date": d}
        for sym, date_map in sym_series.items():
            base = base_values.get(sym)
            curr = date_map.get(d)
            if base and curr and base > 0:
                entry[sym] = round((curr / base) * 100.0, 2)
            else:
                entry[sym] = None
        timeline.append(entry)

    # Compute overall period returns %
    returns: dict[str, float] = {}
    for sym, date_map in sym_series.items():
        base = base_values.get(sym)
        last_val = None
        for d in reversed(sorted_dates):
            if d in date_map:
                last_val = date_map[d]
                break
        if base and last_val and base > 0:
            returns[sym] = round(((last_val - base) / base) * 100.0, 2)
        else:
            returns[sym] = 0.0

    return {
        "symbols": symbols,
        "range": range_key,
        "timeline": timeline,
        "returns": returns,
    }
