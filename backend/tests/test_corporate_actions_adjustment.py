from __future__ import annotations

import datetime as dt

import pytest

from app.services.corporate_actions_adjustment import (
    adjust_price_row,
    calculate_adjustment_factor,
    parse_ratio,
)


def test_parse_ratio() -> None:
    assert parse_ratio("1:10") == (1.0, 10.0)
    assert parse_ratio("10:1") == (10.0, 1.0)
    assert parse_ratio("1:1") == (1.0, 1.0)
    assert parse_ratio("1/2") == (1.0, 2.0)
    assert parse_ratio("invalid") is None
    assert parse_ratio(None) is None


def test_calculate_adjustment_factor_stock_split() -> None:
    # 1:10 or 10:1 split -> historical prices should be 0.1x
    assert calculate_adjustment_factor("split", "1:10") == 0.1
    assert calculate_adjustment_factor("stock split", "10:1") == 0.1
    assert calculate_adjustment_factor("sub-division", "1:5") == 0.2


def test_calculate_adjustment_factor_bonus_issue() -> None:
    # 1:1 bonus -> 1 bonus share for 1 held (total 2 shares) -> price should be 0.5x
    assert calculate_adjustment_factor("bonus", "1:1") == 0.5
    # 1:2 bonus -> 1 bonus for 2 held (total 3 shares) -> price should be 2/3 ≈ 0.6667x
    assert pytest.approx(calculate_adjustment_factor("bonus", "1:2"), 0.001) == 2 / 3


def test_adjust_price_row() -> None:
    # Split on 2025-06-01 with factor 0.1
    points = [(dt.date(2025, 6, 1), 0.1)]

    # Before split: price of 1000 becomes 100
    adj_before = adjust_price_row(1000.0, dt.date(2025, 5, 15), points)
    assert adj_before == 100.0

    # After split: price of 105 remains 105
    adj_after = adjust_price_row(105.0, dt.date(2025, 6, 15), points)
    assert adj_after == 105.0
