"""
Unit tests for app/services/subscription.py — effective_tier resolution,
limit lookups, and trial helpers. Pure unit tests, no database needed.
"""

from __future__ import annotations

from datetime import UTC, datetime, timedelta
from unittest.mock import MagicMock

from app.services.subscription import (
    FREE_SCANNER_SLUGS,
    GRACE_PERIOD_DAYS,
    TIER_LIMITS,
    TRIAL_DURATION_DAYS,
    effective_tier,
    get_limits,
    is_trial_active,
    start_trial,
    trial_days_remaining,
)


def _make_account(
    subscription_tier: str = "free",
    subscription_expires_at: datetime | None = None,
    trial_used_at: datetime | None = None,
) -> MagicMock:
    account = MagicMock()
    account.subscription_tier = subscription_tier
    account.subscription_expires_at = subscription_expires_at
    account.trial_used_at = trial_used_at
    return account


class TestEffectiveTier:
    def test_free_user_no_trial(self):
        account = _make_account()
        assert effective_tier(account) == "free"

    def test_free_user_active_trial(self):
        account = _make_account(
            trial_used_at=datetime.now(UTC) - timedelta(days=1),
        )
        assert effective_tier(account) == "pro"

    def test_free_user_trial_last_day(self):
        account = _make_account(
            trial_used_at=datetime.now(UTC) - timedelta(days=TRIAL_DURATION_DAYS - 1),
        )
        assert effective_tier(account) == "pro"

    def test_free_user_trial_expired(self):
        account = _make_account(
            trial_used_at=datetime.now(UTC) - timedelta(days=TRIAL_DURATION_DAYS + 1),
        )
        assert effective_tier(account) == "free"

    def test_pro_active_subscription(self):
        account = _make_account(
            subscription_tier="pro",
            subscription_expires_at=datetime.now(UTC) + timedelta(days=10),
        )
        assert effective_tier(account) == "pro"

    def test_pro_in_grace_period(self):
        account = _make_account(
            subscription_tier="pro",
            subscription_expires_at=datetime.now(UTC) - timedelta(days=1),
        )
        assert effective_tier(account) == "pro"

    def test_pro_grace_period_last_day(self):
        account = _make_account(
            subscription_tier="pro",
            subscription_expires_at=datetime.now(UTC) - timedelta(days=GRACE_PERIOD_DAYS - 1),
        )
        assert effective_tier(account) == "pro"

    def test_pro_expired_past_grace(self):
        account = _make_account(
            subscription_tier="pro",
            subscription_expires_at=datetime.now(UTC) - timedelta(days=GRACE_PERIOD_DAYS + 1),
        )
        assert effective_tier(account) == "free"

    def test_admin_override_no_expiry(self):
        account = _make_account(
            subscription_tier="pro",
            subscription_expires_at=None,
        )
        assert effective_tier(account) == "pro"

    def test_unknown_tier_defaults_to_free(self):
        account = _make_account(subscription_tier="trader")
        assert effective_tier(account) == "free"


class TestGetLimits:
    def test_free_limits(self):
        limits = get_limits("free")
        assert limits["max_watchlist"] == 20
        assert limits["max_alerts"] == 3
        assert limits["max_screens"] == 3
        assert limits["export_watermark"] is True
        assert limits["dsl_access"] is False

    def test_pro_limits(self):
        limits = get_limits("pro")
        assert limits["max_watchlist"] is None
        assert limits["max_alerts"] == 100
        assert limits["max_screens"] is None
        assert limits["export_watermark"] is False
        assert limits["dsl_access"] is True

    def test_unknown_tier_returns_free_limits(self):
        assert get_limits("invalid") == TIER_LIMITS["free"]


class TestTrialHelpers:
    def test_trial_active(self):
        account = _make_account(trial_used_at=datetime.now(UTC) - timedelta(days=5))
        assert is_trial_active(account) is True

    def test_trial_not_started(self):
        account = _make_account()
        assert is_trial_active(account) is False

    def test_trial_expired(self):
        account = _make_account(
            trial_used_at=datetime.now(UTC) - timedelta(days=TRIAL_DURATION_DAYS + 1)
        )
        assert is_trial_active(account) is False

    def test_trial_days_remaining_active(self):
        account = _make_account(trial_used_at=datetime.now(UTC) - timedelta(days=5))
        remaining = trial_days_remaining(account)
        assert remaining is not None
        assert remaining == TRIAL_DURATION_DAYS - 5 - 1  # -1 for partial day

    def test_trial_days_remaining_not_started(self):
        account = _make_account()
        assert trial_days_remaining(account) is None

    def test_trial_days_remaining_expired(self):
        account = _make_account(
            trial_used_at=datetime.now(UTC) - timedelta(days=TRIAL_DURATION_DAYS + 5)
        )
        assert trial_days_remaining(account) == 0


class TestStartTrial:
    def test_start_trial_sets_trial_used_at(self):
        account = _make_account()
        db = MagicMock()
        assert account.trial_used_at is None
        result = start_trial(db, account)
        assert result is True
        assert account.trial_used_at is not None
        db.commit.assert_called_once()

    def test_start_trial_idempotent_rejects_second_call(self):
        account = _make_account(trial_used_at=datetime.now(UTC) - timedelta(days=5))
        db = MagicMock()
        result = start_trial(db, account)
        assert result is False
        db.commit.assert_not_called()


class TestFreeScannerSlugs:
    def test_exactly_three_free_scanners(self):
        assert len(FREE_SCANNER_SLUGS) == 3

    def test_expected_slugs(self):
        assert "golden-cross" in FREE_SCANNER_SLUGS
        assert "rsi-oversold" in FREE_SCANNER_SLUGS
        assert "volume-spike" in FREE_SCANNER_SLUGS
