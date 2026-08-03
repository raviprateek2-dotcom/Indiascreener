"""Bhavcopy OHLC sanity-bound checks -- pure function tests, no database
needed. Mirrors the style of test_indianapi_validation.py."""

from __future__ import annotations

from app.services.bhavcopy.validation import check_ohlc_row


def test_sane_row_produces_no_flags() -> None:
    flags = check_ohlc_row(open_=100, high=105, low=98, bhav_close=103, our_close=103.1)
    assert flags == []


def test_missing_ohlc_flagged() -> None:
    flags = check_ohlc_row(open_=None, high=105, low=98, bhav_close=103, our_close=103)
    assert any(f["field"] == "open/high/low" for f in flags)


def test_low_greater_than_high_flagged() -> None:
    flags = check_ohlc_row(open_=100, high=95, low=98, bhav_close=97, our_close=97)
    assert any(f["field"] == "low/high" for f in flags)


def test_open_outside_range_flagged() -> None:
    flags = check_ohlc_row(open_=200, high=105, low=98, bhav_close=103, our_close=103)
    assert any(f["field"] == "open" for f in flags)


def test_bhav_close_outside_range_flagged() -> None:
    flags = check_ohlc_row(open_=100, high=105, low=98, bhav_close=200, our_close=200)
    assert any("outside [low=" in f["issue"] for f in flags if f["field"] == "close")


def test_close_disagreement_beyond_tolerance_flagged() -> None:
    # bhav_close=103 vs our_close=90 -- a ~14% disagreement, well past
    # the 2% tolerance.
    flags = check_ohlc_row(open_=100, high=105, low=85, bhav_close=103, our_close=90)
    assert any("differs from IndianAPI close" in f["issue"] for f in flags)


def test_close_disagreement_within_tolerance_not_flagged() -> None:
    # A 0.5% difference -- real rounding/timing noise, not a real issue.
    flags = check_ohlc_row(open_=100, high=105, low=98, bhav_close=103.0, our_close=103.5)
    assert not any("differs from IndianAPI close" in f["issue"] for f in flags)


def test_missing_our_close_skips_disagreement_check_but_not_others() -> None:
    flags = check_ohlc_row(open_=100, high=105, low=98, bhav_close=103, our_close=None)
    assert not any("differs from IndianAPI close" in f["issue"] for f in flags)
