"""Sanity-bound validation — pure function checks, no database needed."""

from __future__ import annotations

from app.services.indianapi.validation import check_price_history_row, check_year_range


def test_missing_close_is_flagged() -> None:
    flags = check_price_history_row(close=None, prev_close=100.0, volume=1000)
    assert any(f["field"] == "close" for f in flags)


def test_non_positive_close_is_flagged() -> None:
    flags = check_price_history_row(close=-5.0, prev_close=100.0, volume=1000)
    assert any("non-positive" in f["issue"] for f in flags)


def test_negative_volume_is_flagged() -> None:
    flags = check_price_history_row(close=100.0, prev_close=100.0, volume=-1)
    assert any(f["field"] == "volume" for f in flags)


def test_normal_row_is_not_flagged() -> None:
    flags = check_price_history_row(close=101.0, prev_close=100.0, volume=5000)
    assert flags == []


def test_large_unexplained_move_is_flagged() -> None:
    flags = check_price_history_row(close=200.0, prev_close=100.0, volume=5000)
    assert any("move" in f["issue"] for f in flags)


def test_year_high_below_year_low_is_flagged() -> None:
    flags = check_year_range(current_price=100.0, year_high=90.0, year_low=95.0)
    assert any(f["field"] == "yearHigh/yearLow" for f in flags)


def test_current_price_far_above_year_high_is_flagged() -> None:
    flags = check_year_range(current_price=150.0, year_high=100.0, year_low=50.0)
    assert any(f["field"] == "currentPrice" for f in flags)


def test_current_price_slightly_above_year_high_is_tolerated() -> None:
    # Within the 5% tolerance band — a fresh intraday high shouldn't flag.
    flags = check_year_range(current_price=103.0, year_high=100.0, year_low=50.0)
    assert flags == []
