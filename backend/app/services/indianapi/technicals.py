"""
RSI-14 and MACD, computed from our own ingested close-price series.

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

Both take a chronologically-ascending list of closes and return a
same-length list aligned to the input, with `None` wherever there isn't
yet enough history to compute a real value (never a fabricated 0 or a
value computed from a too-short window).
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
