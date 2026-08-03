"""Budget governor: degrades by priority as usage climbs, per
BUILD_PLAN.md Prompt 3 Step 3 ("degrades gracefully ... rather than fail
outright"). Uses the real `db` fixture (external-transaction pattern,
rolled back after each test) against the real configured Postgres.

Two things make this table awkward to test against directly:

1. It's month-keyed and shared with whatever the worker or manual
   verification scripts have genuinely written this month outside any
   test transaction (e.g. scripts/smoke_test_worker.py writes real,
   committed rows) — so tests can never assume a zero starting count.
2. `record_call` increments an existing row rather than setting an
   absolute value.

Every test below reads the real baseline via `budget.current_usage(db)`
first, then computes how much *additional* usage (via a synthetic
`/__test_endpoint__` key, never a real one) is needed to reach the
absolute usage level the test actually wants to exercise.
"""

from __future__ import annotations

from sqlalchemy.orm import Session

from app.core.config import settings
from app.services.indianapi import budget

_TEST_ENDPOINT = "/__test_endpoint__"


def _push_usage_to(db: Session, target_total: int) -> None:
    baseline = budget.current_usage(db)
    delta = target_total - baseline
    if delta > 0:
        budget.record_call(db, _TEST_ENDPOINT, count=delta)


def test_below_soft_limit_allows_everything(db: Session) -> None:
    _push_usage_to(db, 100)  # well under any reasonable soft limit
    assert budget.should_allow(db, budget.Priority.CRITICAL)
    assert budget.should_allow(db, budget.Priority.STANDARD)
    assert budget.should_allow(db, budget.Priority.MARKET_WIDE)
    assert budget.should_allow(db, budget.Priority.LOW)


def test_over_hard_budget_refuses_everything(db: Session) -> None:
    _push_usage_to(db, settings.indianapi_monthly_budget + 1)
    assert not budget.should_allow(db, budget.Priority.CRITICAL)
    assert not budget.should_allow(db, budget.Priority.LOW)


def test_between_soft_and_hard_limit_cuts_low_priority_first(db: Session) -> None:
    soft = int(settings.indianapi_monthly_budget * settings.indianapi_budget_soft_limit_pct)
    # Just barely over the soft limit: LOW should be the first thing cut,
    # CRITICAL should still be allowed.
    _push_usage_to(db, soft + 1)
    assert budget.should_allow(db, budget.Priority.CRITICAL)
    assert not budget.should_allow(db, budget.Priority.LOW)


def test_critical_priority_never_auto_cut(db: Session) -> None:
    # Right at the edge of the hard budget (but not over it) — even here,
    # CRITICAL should still be allowed; that's a capacity problem to
    # alert on, not something the governor silently papers over.
    _push_usage_to(db, settings.indianapi_monthly_budget - 1)
    assert budget.should_allow(db, budget.Priority.CRITICAL)


def test_current_usage_reflects_recorded_calls(db: Session) -> None:
    # Uses the shared `db` fixture like every other test in this file —
    # record_call's internal commits are captured by the fixture's
    # savepoint-rollback pattern (see tests/conftest.py) same as
    # everywhere else, so this doesn't leave synthetic rows behind.
    baseline = budget.current_usage(db)
    budget.record_call(db, _TEST_ENDPOINT, count=10)
    budget.record_call(db, _TEST_ENDPOINT + "_2", count=5)
    assert budget.current_usage(db) == baseline + 15
