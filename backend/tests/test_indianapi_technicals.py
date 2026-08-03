"""
RSI-14 / MACD computed locally (decided with user — no verified
IndianAPI source, see docs/PROMPT3_DATA_DICTIONARY.md). Checks against
known reference behavior, not just "doesn't crash."
"""

from __future__ import annotations

from app.services.indianapi.technicals import compute_macd, compute_rsi_14


def test_rsi_insufficient_data_returns_all_none() -> None:
    closes = [100.0, 101.0, 102.0]  # far fewer than the 14-period minimum
    result = compute_rsi_14(closes)
    assert len(result) == len(closes)
    assert all(v is None for v in result)


def test_rsi_all_gains_approaches_100() -> None:
    # Strictly increasing series -> no losses -> RSI should be at/near 100.
    closes = [100.0 + i for i in range(30)]
    result = compute_rsi_14(closes)
    real_values = [v for v in result if v is not None]
    assert real_values, "expected at least one computed RSI value"
    assert all(v > 95 for v in real_values)


def test_rsi_all_losses_approaches_0() -> None:
    closes = [130.0 - i for i in range(30)]
    result = compute_rsi_14(closes)
    real_values = [v for v in result if v is not None]
    assert real_values
    assert all(v < 5 for v in real_values)


def test_rsi_bounded_between_0_and_100() -> None:
    closes = [100.0, 102.0, 99.0, 105.0, 101.0, 98.0, 110.0, 95.0, 120.0, 90.0] * 3
    result = compute_rsi_14(closes)
    for v in result:
        if v is not None:
            assert 0.0 <= v <= 100.0


def test_macd_insufficient_data_returns_all_none() -> None:
    closes = [100.0] * 10  # fewer than the 26-period slow EMA needs
    macd_line, signal_line = compute_macd(closes)
    assert all(v is None for v in macd_line)
    assert all(v is None for v in signal_line)


def test_macd_flat_series_is_near_zero() -> None:
    # Constant price -> both EMAs converge to the same value -> MACD ~ 0.
    closes = [100.0] * 60
    macd_line, _signal_line = compute_macd(closes)
    real_values = [v for v in macd_line if v is not None]
    assert real_values
    assert all(abs(v) < 0.01 for v in real_values)


def test_macd_and_signal_same_length_as_input() -> None:
    closes = [100.0 + (i % 7) for i in range(60)]
    macd_line, signal_line = compute_macd(closes)
    assert len(macd_line) == len(closes)
    assert len(signal_line) == len(closes)
