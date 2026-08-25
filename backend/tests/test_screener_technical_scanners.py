"""Technical scanner predicates -- pure function tests, no database
needed. Every predicate must treat missing/None inputs as "doesn't
match" (never a crash, never a false positive) -- same discipline as
the fundamental screener's evaluator."""

from __future__ import annotations

from app.services.screener.technical_scanners import SCANNERS, SCANNERS_BY_SLUG


def test_golden_cross_matches_when_sma50_just_crossed_above_sma200() -> None:
    predicate = SCANNERS_BY_SLUG["golden-cross"].predicate
    row = {"sma_50": 105, "sma_200": 100, "prev_sma_50": 98, "prev_sma_200": 100}
    assert predicate(row) is True


def test_golden_cross_does_not_match_if_already_above_yesterday() -> None:
    predicate = SCANNERS_BY_SLUG["golden-cross"].predicate
    row = {"sma_50": 106, "sma_200": 100, "prev_sma_50": 105, "prev_sma_200": 100}
    assert predicate(row) is False  # no cross -- was already above


def test_golden_cross_missing_prev_data_never_matches() -> None:
    predicate = SCANNERS_BY_SLUG["golden-cross"].predicate
    assert predicate({"sma_50": 105, "sma_200": 100}) is False
    assert predicate({}) is False


def test_death_cross_matches_when_sma50_just_crossed_below_sma200() -> None:
    predicate = SCANNERS_BY_SLUG["death-cross"].predicate
    row = {"sma_50": 95, "sma_200": 100, "prev_sma_50": 102, "prev_sma_200": 100}
    assert predicate(row) is True


def test_death_cross_does_not_match_if_already_below_yesterday() -> None:
    predicate = SCANNERS_BY_SLUG["death-cross"].predicate
    row = {"sma_50": 90, "sma_200": 100, "prev_sma_50": 95, "prev_sma_200": 100}
    assert predicate(row) is False


def test_rsi_oversold_and_overbought_thresholds() -> None:
    oversold = SCANNERS_BY_SLUG["rsi-oversold"].predicate
    overbought = SCANNERS_BY_SLUG["rsi-overbought"].predicate

    assert oversold({"rsi_14": 25}) is True
    assert oversold({"rsi_14": 35}) is False
    assert oversold({"rsi_14": None}) is False
    assert oversold({}) is False

    assert overbought({"rsi_14": 75}) is True
    assert overbought({"rsi_14": 65}) is False
    assert overbought({"rsi_14": None}) is False


def test_volume_spike_requires_at_least_double_prior_volume() -> None:
    predicate = SCANNERS_BY_SLUG["volume-spike"].predicate
    assert predicate({"volume": 200, "prev_volume": 100}) is True
    assert predicate({"volume": 199, "prev_volume": 100}) is False
    assert predicate({"volume": 200, "prev_volume": 0}) is False  # no div-by-zero crash
    assert predicate({"volume": 200, "prev_volume": None}) is False
    assert predicate({"volume": None, "prev_volume": 100}) is False


def test_near_52wk_high_and_low_bands() -> None:
    near_high = SCANNERS_BY_SLUG["near-52wk-high"].predicate
    near_low = SCANNERS_BY_SLUG["near-52wk-low"].predicate

    assert near_high({"close": 99, "high_52wk": 100}) is True  # within 2%
    assert near_high({"close": 90, "high_52wk": 100}) is False  # too far below
    assert near_high({"close": 99, "high_52wk": None}) is False

    assert near_low({"close": 101, "low_52wk": 100}) is True  # within 2%
    assert near_low({"close": 110, "low_52wk": 100}) is False  # too far above
    assert near_low({"close": 101, "low_52wk": 0}) is False  # no div-by-zero crash


def test_doji_matches_small_body_relative_to_range() -> None:
    predicate = SCANNERS_BY_SLUG["doji"].predicate
    assert (
        predicate({"open": 100, "close": 100.5, "high": 105, "low": 95}) is True
    )  # body=0.5, range=10
    assert (
        predicate({"open": 100, "close": 104, "high": 105, "low": 95}) is False
    )  # body=4, too big
    assert (
        predicate({"open": 100, "close": 100, "high": 100, "low": 100}) is False
    )  # zero range, no crash
    assert predicate({"open": 100, "close": 100.5}) is False  # missing high/low


def test_bullish_engulfing_requires_red_then_engulfing_green() -> None:
    predicate = SCANNERS_BY_SLUG["bullish-engulfing"].predicate
    # Yesterday red (105->100), today green (99->107) engulfing it.
    row = {"open": 99, "close": 107, "prev_open": 105, "prev_close": 100}
    assert predicate(row) is True

    # Green today but doesn't fully engulf yesterday's body.
    row = {"open": 101, "close": 103, "prev_open": 105, "prev_close": 100}
    assert predicate(row) is False

    # Yesterday was green, not red -- can't be a bullish engulfing.
    row = {"open": 99, "close": 107, "prev_open": 100, "prev_close": 105}
    assert predicate(row) is False

    assert predicate({"open": 99, "close": 107}) is False  # missing prev data


def test_bearish_engulfing_requires_green_then_engulfing_red() -> None:
    predicate = SCANNERS_BY_SLUG["bearish-engulfing"].predicate
    # Yesterday green (100->105), today red (106->98) engulfing it.
    row = {"open": 106, "close": 98, "prev_open": 100, "prev_close": 105}
    assert predicate(row) is True

    row = {"open": 106, "close": 98, "prev_open": 105, "prev_close": 100}  # yesterday was red
    assert predicate(row) is False


def test_hammer_requires_long_lower_wick_and_small_upper_wick() -> None:
    predicate = SCANNERS_BY_SLUG["hammer"].predicate
    # body=2 (100->102), lower_wick=10 (>=2x body), upper_wick=0.5 (<=0.3x body)
    assert predicate({"open": 100, "close": 102, "high": 102.5, "low": 90}) is True

    # Same body/lower wick, but a large upper wick -- not a hammer shape.
    assert predicate({"open": 100, "close": 102, "high": 110, "low": 90}) is False

    # Same body, but lower wick too short.
    assert predicate({"open": 100, "close": 102, "high": 102.5, "low": 99}) is False

    # Zero body -- guarded, not a crash.
    assert predicate({"open": 100, "close": 100, "high": 105, "low": 95}) is False

    assert predicate({"open": 100, "close": 102}) is False  # missing high/low


def test_shooting_star_candlestick() -> None:
    predicate = SCANNERS_BY_SLUG["shooting-star"].predicate
    # body=2 (102->100), upper_wick=10 (>=2x body), lower_wick=0.5 (<=0.3x body)
    assert predicate({"open": 102, "close": 100, "high": 112, "low": 99.5}) is True
    # Lower wick too long
    assert predicate({"open": 102, "close": 100, "high": 112, "low": 90}) is False
    # Missing fields
    assert predicate({"open": 102, "close": 100}) is False


def test_bullish_harami_candlestick() -> None:
    predicate = SCANNERS_BY_SLUG["bullish-harami"].predicate
    # Yesterday big red (110->100), today small green (102->108) inside yesterday
    assert predicate({"open": 102, "close": 108, "prev_open": 110, "prev_close": 100}) is True
    # Today breaks outside yesterday's range
    assert predicate({"open": 98, "close": 108, "prev_open": 110, "prev_close": 100}) is False
    # Missing data
    assert predicate({"open": 102, "close": 108}) is False


def test_bearish_harami_candlestick() -> None:
    predicate = SCANNERS_BY_SLUG["bearish-harami"].predicate
    # Yesterday big green (100->110), today small red (108->102) inside yesterday
    assert predicate({"open": 108, "close": 102, "prev_open": 100, "prev_close": 110}) is True
    # Today breaks outside
    assert predicate({"open": 112, "close": 102, "prev_open": 100, "prev_close": 110}) is False
    # Missing data
    assert predicate({"open": 108, "close": 102}) is False


def test_all_scanners_registered_with_unique_slugs() -> None:
    assert len(SCANNERS) >= 11
    slugs = [s.slug for s in SCANNERS]
    assert len(slugs) == len(set(slugs))
    assert set(slugs) == set(SCANNERS_BY_SLUG)


def test_every_scanner_has_a_category() -> None:
    valid_categories = {"crossover", "rsi", "breakout", "volume", "candlestick"}
    for scanner in SCANNERS:
        assert scanner.category in valid_categories
