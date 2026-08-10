"""
RSI-14, MACD, and (Prompt 17 Slice A) EMA/Bollinger/OBV/volatility/
volume-ratio, all computed from our own ingested close/volume series.

Decided with the user (see docs/PROMPT3_DATA_DICTIONARY.md): no verified
IndianAPI endpoint provides these — `/historical_data`'s `sm` filter
looked like it might be "SMA" from the name, but real inspection showed
it's margin data (GPM/OPM/NPM), not technicals. DMA50/DMA200 genuinely
are available directly from IndianAPI and are NOT recomputed here — only
what has no IndianAPI source gets computed locally.

Standard formulas, not a novel implementation:
- RSI-14: Wilder's smoothing (the original, most common RSI definition —
  not a simple moving average of gains/losses).
- MACD: EMA-12 minus EMA-26; signal line is EMA-9 of the MACD line.
  EMAs are seeded with a simple average of the first N values, standard
  practice to avoid an arbitrarily-weighted cold start.
- EMA-20/50/200: same _ema_series helper MACD already uses, exposed
  directly. EMA-200 specifically needs ~200 real daily closes -- this
  module's caller was extended from a 6-month to a 1-year
  /historical_data fetch specifically to make that possible (confirmed
  for real: period=1yr still returns daily granularity, ~245 points;
  period=6m only gave ~121, not enough for EMA-200's 200-value minimum).
- Bollinger %B: (close - lower band) / (upper band - lower band), where
  the bands are a 20-period SMA +/- 2 standard deviations of closes over
  that same window. 0 = at the lower band, 1 = at the upper band; can
  fall outside [0, 1] when price is outside the bands entirely.
- OBV (On-Balance Volume): a cumulative running total, not a windowed
  indicator -- today's volume is added when close rises, subtracted
  when it falls, unchanged when flat. Valid from the first data point
  (starts at 0), unlike everything else in this module, which needs a
  burn-in window.
- Annualized volatility: standard deviation of daily simple returns over
  a trailing 20-day window, annualized by sqrt(252) (the conventional
  trading-days-per-year figure), expressed as a percentage.
- Volume ratio: a day's volume divided by the trailing 20-day average
  volume (the average includes that day itself, a common simplification
  -- documented here rather than silently chosen).

ATR and ADX (also named in the original plan) are deliberately NOT
implemented here: both need real daily high/low, not just close, and a
real spot-check found market_data.price_history has that for only 2
rows total across the whole table right now (see PROJECT_STATUS.md's
Prompt 17 session) -- the Bhavcopy OHLC ingestion mechanism itself was
verified working correctly at full real scale in that same session, so
this isn't a code bug, just not enough accumulated real history yet to
back a real ATR-14/ADX-14. Revisit once that backfills naturally.

Every function here takes a chronologically-ascending series and
returns a same-length list aligned to the input, with `None` wherever
there isn't yet enough history to compute a real value (never a
fabricated 0 or a value computed from a too-short window) -- OBV is the
one exception, since it's valid from the first point by definition.
"""

from __future__ import annotations


def _ema_series(values: list[float], period: int) -> list[float | None]:
    if len(values) < period:
        return [None] * len(values)

    k = 2 / (period + 1)
    out: list[float | None] = [None] * (period - 1)
    seed = sum(values[:period]) / period
    out.append(seed)
    prev = seed
    for v in values[period:]:
        cur = v * k + prev * (1 - k)
        out.append(cur)
        prev = cur
    return out


def compute_rsi_14(closes: list[float], period: int = 14) -> list[float | None]:
    n = len(closes)
    if n <= period:
        return [None] * n

    out: list[float | None] = [None] * period
    changes = [closes[i] - closes[i - 1] for i in range(1, n)]
    gains = [max(c, 0.0) for c in changes]
    losses = [max(-c, 0.0) for c in changes]

    avg_gain = sum(gains[:period]) / period
    avg_loss = sum(losses[:period]) / period

    def _rsi(avg_gain: float, avg_loss: float) -> float:
        if avg_loss == 0:
            return 100.0
        rs = avg_gain / avg_loss
        return 100 - (100 / (1 + rs))

    out.append(_rsi(avg_gain, avg_loss))

    for i in range(period, len(gains)):
        avg_gain = (avg_gain * (period - 1) + gains[i]) / period
        avg_loss = (avg_loss * (period - 1) + losses[i]) / period
        out.append(_rsi(avg_gain, avg_loss))

    return out


def compute_macd(
    closes: list[float], fast: int = 12, slow: int = 26, signal: int = 9
) -> tuple[list[float | None], list[float | None]]:
    ema_fast = _ema_series(closes, fast)
    ema_slow = _ema_series(closes, slow)

    macd_line: list[float | None] = [
        (f - s) if (f is not None and s is not None) else None
        for f, s in zip(ema_fast, ema_slow, strict=True)
    ]

    # Signal line is an EMA of the MACD line itself, computed only over
    # the contiguous non-None tail (MACD isn't defined until `slow`
    # values in).
    first_valid = next((i for i, v in enumerate(macd_line) if v is not None), None)
    if first_valid is None:
        return macd_line, [None] * len(closes)

    macd_values = [v for v in macd_line[first_valid:] if v is not None]
    signal_tail = _ema_series(macd_values, signal)
    # Explicit `list[float | None]` annotation on the padding, not just
    # on the final `signal_line` -- mypy infers a bare `[None] * n` as
    # `list[None]`, and `list` is invariant, so `list[None] + list[float
    # | None]` doesn't typecheck even though it's correct at runtime.
    padding: list[float | None] = [None] * first_valid
    signal_line: list[float | None] = padding + signal_tail

    return macd_line, signal_line


def compute_ema(closes: list[float], period: int) -> list[float | None]:
    """Thin public wrapper -- MACD already relies on _ema_series
    internally; Prompt 17 Slice A needs the plain EMA itself (20/50/200)
    as its own metric, not just as an intermediate for MACD."""
    return _ema_series(closes, period)


def compute_bollinger_pct_b(
    closes: list[float], period: int = 20, num_std: float = 2.0
) -> list[float | None]:
    n = len(closes)
    out: list[float | None] = [None] * n
    for i in range(period - 1, n):
        window = closes[i - period + 1 : i + 1]
        mean = sum(window) / period
        variance = sum((x - mean) ** 2 for x in window) / period
        std = variance**0.5
        if std == 0:
            continue
        upper = mean + num_std * std
        lower = mean - num_std * std
        out[i] = (closes[i] - lower) / (upper - lower)
    return out


def compute_obv(closes: list[float], volumes: list[float]) -> list[float | None]:
    n = len(closes)
    if n == 0 or len(volumes) != n:
        return [None] * n
    out: list[float | None] = [0.0]
    running = 0.0
    for i in range(1, n):
        if closes[i] > closes[i - 1]:
            running += volumes[i]
        elif closes[i] < closes[i - 1]:
            running -= volumes[i]
        out.append(running)
    return out


def compute_annualized_volatility(closes: list[float], period: int = 20) -> list[float | None]:
    n = len(closes)
    out: list[float | None] = [None] * n
    returns = [
        (closes[i] - closes[i - 1]) / closes[i - 1] if closes[i - 1] else None for i in range(1, n)
    ]
    for i in range(period, n):
        window = returns[i - period : i]
        numeric_window = [r for r in window if r is not None]
        if len(numeric_window) != len(window):
            continue
        mean = sum(numeric_window) / period
        variance = sum((r - mean) ** 2 for r in numeric_window) / period
        out[i] = (variance**0.5) * (252**0.5) * 100
    return out


def compute_volume_ratio(volumes: list[float], period: int = 20) -> list[float | None]:
    n = len(volumes)
    out: list[float | None] = [None] * n
    for i in range(period - 1, n):
        window = volumes[i - period + 1 : i + 1]
        avg = sum(window) / period
        if avg == 0:
            continue
        out[i] = volumes[i] / avg
    return out
