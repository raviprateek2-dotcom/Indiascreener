"""
Prompt 21 -- subscription tier resolution and limit definitions.

The single source of truth for "what tier is this user effectively on
right now?" All tier-gating code calls effective_tier() rather than
reading account.subscription_tier directly, because the raw column
does not account for trial status, expiry, or the 3-day grace period.
"""

from __future__ import annotations

from datetime import UTC, datetime, timedelta
from typing import TYPE_CHECKING

if TYPE_CHECKING:
    from sqlalchemy.orm import Session

    from app.models.users import Account

TRIAL_DURATION_DAYS = 14
GRACE_PERIOD_DAYS = 3

TIER_LIMITS: dict[str, dict] = {
    "free": {
        "max_watchlist": 20,
        "max_alerts": 3,
        "max_screens": 3,
        "export_watermark": True,
        "dsl_access": False,
        "key_metrics_access": False,
    },
    "pro": {
        "max_watchlist": None,
        "max_alerts": 100,
        "max_screens": None,
        "export_watermark": False,
        "dsl_access": True,
        "key_metrics_access": True,
    },
}

FREE_SCANNER_SLUGS: frozenset[str] = frozenset(
    {
        "golden-cross",
        "rsi-oversold",
        "volume-spike",
    }
)


def effective_tier(account: Account) -> str:
    """Resolve the user's current effective tier.

    Resolution order:
    1. free + active trial → pro
    2. pro + no expiry (admin override) → pro
    3. pro + within expiry + grace → pro
    4. pro + expired past grace → free
    5. everything else → free
    """
    now = datetime.now(UTC)

    if account.subscription_tier == "free":
        if (
            account.trial_used_at is not None
            and account.trial_used_at + timedelta(days=TRIAL_DURATION_DAYS) > now
        ):
            return "pro"
        return "free"

    if account.subscription_tier == "pro":
        if account.subscription_expires_at is None:
            return "pro"
        if account.subscription_expires_at + timedelta(days=GRACE_PERIOD_DAYS) > now:
            return "pro"
        return "free"

    return "free"


def get_limits(tier: str) -> dict:
    return TIER_LIMITS.get(tier, TIER_LIMITS["free"])


def start_trial(db: Session, account: Account) -> bool:
    """Activate 14-day Pro trial. Returns False if already used."""
    if account.trial_used_at is not None:
        return False
    account.trial_used_at = datetime.now(UTC)
    db.commit()
    return True


def is_trial_active(account: Account) -> bool:
    if account.trial_used_at is None:
        return False
    now = datetime.now(UTC)
    return account.trial_used_at + timedelta(days=TRIAL_DURATION_DAYS) > now


def trial_days_remaining(account: Account) -> int | None:
    if account.trial_used_at is None:
        return None
    now = datetime.now(UTC)
    end = account.trial_used_at + timedelta(days=TRIAL_DURATION_DAYS)
    remaining = (end - now).days
    return max(remaining, 0) if remaining > 0 else 0
