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


def test_all_seven_scanners_registered_with_unique_slugs() -> None:
    assert len(SCANNERS) == 7
    slugs = [s.slug for s in SCANNERS]
    assert len(slugs) == len(set(slugs))
    assert set(slugs) == set(SCANNERS_BY_SLUG)


def test_every_scanner_has_a_category() -> None:
    valid_categories = {"crossover", "rsi", "breakout", "volume"}
    for scanner in SCANNERS:
        assert scanner.category in valid_categories
