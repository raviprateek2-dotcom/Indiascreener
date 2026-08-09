"""
RSI-14 / MACD computed locally (decided with user — no verified
IndianAPI source, see docs/PROMPT3_DATA_DICTIONARY.md). Checks against
known reference behavior, not just "doesn't crash."
"""

from __future__ import annotations

from app.services.indianapi.technicals import (
    compute_annualized_volatility,
    compute_bollinger_pct_b,
    compute_ema,
    compute_macd,
    compute_obv,
    compute_rsi_14,
    compute_volume_ratio,
)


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


# --------------------------------------------------------------------------
# Prompt 17 Slice A
# --------------------------------------------------------------------------


def test_compute_ema_insufficient_data_returns_all_none() -> None:
    closes = [100.0, 101.0, 102.0]  # far fewer than a 20-period EMA needs
    result = compute_ema(closes, 20)
    assert all(v is None for v in result)


def test_compute_ema_flat_series_equals_the_flat_price() -> None:
    closes = [100.0] * 30
    result = compute_ema(closes, 20)
    real_values = [v for v in result if v is not None]
    assert real_values
    assert all(abs(v - 100.0) < 1e-9 for v in real_values)


def test_compute_ema_200_needs_the_1yr_fetch_window() -> None:
    # The whole reason _ingest_price_technicals_one was switched from a
    # 6-month to a 1-year /historical_data fetch (see worker.py) -- 121
    # points (the old window) isn't enough for EMA-200; ~245 points (the
    # new window) is.
    assert all(v is None for v in compute_ema([100.0] * 121, 200))
    assert any(v is not None for v in compute_ema([100.0] * 245, 200))


def test_compute_bollinger_pct_b_flat_series_is_none_zero_stdev() -> None:
    # A perfectly flat series has zero standard deviation -- the bands
    # collapse to a single point, and %B is left None rather than a
    # division by zero or a fabricated value.
    closes = [100.0] * 25
    result = compute_bollinger_pct_b(closes)
    assert all(v is None for v in result)


def test_compute_bollinger_pct_b_bounded_near_0_and_1_at_the_extremes() -> None:
    # A series that spikes sharply above its own recent 20-day range
    # should read close to or above 1 (near/above the upper band); one
    # that drops sharply below should read close to or below 0.
    rising = [100.0] * 20 + [130.0]
    result = compute_bollinger_pct_b(rising)
    assert result[-1] is not None
    assert result[-1] > 0.9

    falling = [100.0] * 20 + [70.0]
    result = compute_bollinger_pct_b(falling)
    assert result[-1] is not None
    assert result[-1] < 0.1


def test_compute_obv_rising_series_is_monotonically_increasing() -> None:
    closes = [100.0 + i for i in range(10)]
    volumes = [1000.0] * 10
    result = compute_obv(closes, volumes)
    assert result[0] == 0.0
    for i in range(1, len(result)):
        assert result[i] > result[i - 1]


def test_compute_obv_falling_series_is_monotonically_decreasing() -> None:
    closes = [110.0 - i for i in range(10)]
    volumes = [1000.0] * 10
    result = compute_obv(closes, volumes)
    for i in range(1, len(result)):
        assert result[i] < result[i - 1]


def test_compute_obv_mismatched_lengths_returns_all_none() -> None:
    assert compute_obv([100.0, 101.0], [1000.0]) == [None, None]


def test_compute_annualized_volatility_flat_series_is_zero() -> None:
    closes = [100.0] * 30
    result = compute_annualized_volatility(closes)
    real_values = [v for v in result if v is not None]
    assert real_values
    assert all(v == 0.0 for v in real_values)


def test_compute_annualized_volatility_more_volatile_series_scores_higher() -> None:
    calm = [100.0 + (i % 2) * 0.1 for i in range(30)]
    wild = [100.0 + (i % 2) * 20 for i in range(30)]
    calm_result = [v for v in compute_annualized_volatility(calm) if v is not None]
    wild_result = [v for v in compute_annualized_volatility(wild) if v is not None]
    assert calm_result and wild_result
    assert max(wild_result) > max(calm_result)


def test_compute_volume_ratio_at_average_is_one() -> None:
    volumes = [1000.0] * 25
    result = compute_volume_ratio(volumes)
    real_values = [v for v in result if v is not None]
    assert real_values
    assert all(abs(v - 1.0) < 1e-9 for v in real_values)


def test_compute_volume_ratio_spike_day_is_above_one() -> None:
    volumes = [1000.0] * 20 + [5000.0]
    result = compute_volume_ratio(volumes)
    assert result[-1] is not None
    assert result[-1] > 1.0
