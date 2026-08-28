"""Pure-function tests for data-health alert detection (ultra-stability Step 6)."""

from __future__ import annotations

from app.services.data_health_alerts import (
    COVERAGE_DROP_TOLERANCE,
    _coverage_counts,
    detect_coverage_regressions,
)


def _matrix(price_ok: int, annual_ok: int, fully_ok: int) -> dict:
    return {
        "fully_ok": fully_ok,
        "tally": {
            "price": {"ok": price_ok},
            "annual": {"ok": annual_ok},
        },
    }


def test_coverage_counts_flattens_tally_and_fully_ok():
    counts = _coverage_counts(_matrix(983, 977, 956))
    assert counts["price"] == 983
    assert counts["annual"] == 977
    assert counts["_fully_ok"] == 956


def test_no_regression_without_previous_snapshot():
    assert detect_coverage_regressions({"price": 983}, None) == []


def test_no_regression_when_steady():
    prev = {"price": 983, "annual": 977}
    assert detect_coverage_regressions(dict(prev), prev) == []


def test_small_wobble_within_tolerance_is_not_an_alert():
    prev = {"price": 983}
    # dropped by exactly the tolerance -> not yet an alert
    assert detect_coverage_regressions({"price": 983 - COVERAGE_DROP_TOLERANCE}, prev) == []


def test_real_drop_beyond_tolerance_alerts():
    prev = {"price": 983}
    alerts = detect_coverage_regressions({"price": 983 - COVERAGE_DROP_TOLERANCE - 1}, prev)
    assert len(alerts) == 1
    assert "coverage regression [price]" in alerts[0]


def test_improvement_is_never_an_alert():
    prev = {"annual": 950}
    assert detect_coverage_regressions({"annual": 977}, prev) == []


def test_new_vertical_absent_from_previous_is_skipped():
    prev = {"price": 983}
    assert detect_coverage_regressions({"price": 983, "shareholding": 991}, prev) == []
