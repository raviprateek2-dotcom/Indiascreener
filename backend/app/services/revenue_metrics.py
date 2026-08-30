"""
Revenue operations metrics — BUILD_PLAN.md Prompt 23.

The goal of this module is that the founder can read MRR, trial→paid
conversion, churn, and the signups trend off the admin dashboard *without
ever writing a SQL query*. Everything below is derived from two honest
sources of truth:

  * ``users.accounts`` — the current-state snapshot (who is on what tier
    right now, when they signed up, when their trial started).
  * ``payments.subscription_history`` — the event log written by the
    Razorpay webhook handler (``activated`` / ``charged`` / ``cancelled``
    / ``payment_failed``) and by the lifetime-purchase confirmation
    (``lifetime``).

Deliberate honesty choices, so no number here overstates reality:

  * MRR counts **only recurring** Pro (``expires_at IS NOT NULL``) at the
    monthly headline price. Lifetime members paid once and admin comps
    pay nothing — neither recurs, so folding them into MRR would inflate
    it. They are reported separately.
  * A *paid* lifetime member (has a ``lifetime`` history row) is counted
    apart from an admin-comped "pro forever" account, even though both
    look identical on the accounts row (pro + no expiry).
  * Every rate carries its own denominator in the payload, so a ratio can
    never be read without the base it came from.
"""

from __future__ import annotations

from datetime import UTC, datetime, timedelta

import redis as redis_lib
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.config import settings
from app.models.payments import SubscriptionHistory
from app.models.users import Account
from app.services.razorpay import LIFETIME_PRICE_INR, MONTHLY_PRICE_INR
from app.services.subscription import TRIAL_DURATION_DAYS

_CHURN_WINDOW_DAYS = 30
_TREND_WEEKS = 8


def _kill_switch_on() -> bool:
    r = redis_lib.from_url(settings.redis_url)
    return r.get("payments:kill_switch") == b"1"


def _signups_trend(db: Session, now: datetime) -> list[dict]:
    """New accounts per ISO week for the last ``_TREND_WEEKS`` weeks,
    oldest first. Weeks with no signups are returned as zero rather than
    omitted, so the series is always a fixed, gap-free length."""
    window_start = now - timedelta(weeks=_TREND_WEEKS)
    rows = db.execute(
        select(
            func.date_trunc("week", Account.created_at).label("week"),
            func.count(Account.id),
        )
        .where(Account.created_at >= window_start)
        .group_by("week")
    ).all()
    by_week = {row[0].date().isoformat(): row[1] for row in rows if row[0] is not None}

    # Build the fixed-length series from the Monday of the current ISO week
    # backwards, filling gaps with zero.
    monday = (now - timedelta(days=now.weekday())).date()
    series: list[dict] = []
    for i in range(_TREND_WEEKS - 1, -1, -1):
        wk = (monday - timedelta(weeks=i)).isoformat()
        series.append({"week_start": wk, "count": int(by_week.get(wk, 0))})
    return series


def compute_revenue_metrics(db: Session) -> dict:
    now = datetime.now(UTC)
    trial_cutoff = now - timedelta(days=TRIAL_DURATION_DAYS)
    churn_cutoff = now - timedelta(days=_CHURN_WINDOW_DAYS)

    total = db.query(func.count(Account.id)).scalar() or 0

    pro_recurring = (
        db.query(func.count(Account.id))
        .filter(
            Account.subscription_tier == "pro",
            Account.subscription_expires_at.isnot(None),
        )
        .scalar()
        or 0
    )
    pro_no_expiry = (
        db.query(func.count(Account.id))
        .filter(
            Account.subscription_tier == "pro",
            Account.subscription_expires_at.is_(None),
        )
        .scalar()
        or 0
    )
    pro_total = pro_recurring + pro_no_expiry

    # Paid lifetime members: distinct accounts with a "lifetime" purchase
    # event that are still pro + non-expiring. The rest of pro_no_expiry are
    # admin comps.
    lifetime_paid = (
        db.query(func.count(func.distinct(SubscriptionHistory.user_id)))
        .join(Account, Account.id == SubscriptionHistory.user_id)
        .filter(
            SubscriptionHistory.action == "lifetime",
            Account.subscription_tier == "pro",
            Account.subscription_expires_at.is_(None),
        )
        .scalar()
        or 0
    )
    pro_comp = max(pro_no_expiry - lifetime_paid, 0)

    trial_active = (
        db.query(func.count(Account.id))
        .filter(
            Account.subscription_tier == "free",
            Account.trial_used_at.isnot(None),
            Account.trial_used_at > trial_cutoff,
        )
        .scalar()
        or 0
    )
    free_count = total - pro_total - trial_active

    # Trial -> paid conversion. Every signup starts a trial (see
    # auth/oauth start_trial), so "trials started" is every account that has
    # ever had a trial; "converted" are those now on paid Pro.
    trials_started = (
        db.query(func.count(Account.id)).filter(Account.trial_used_at.isnot(None)).scalar() or 0
    )
    trials_converted = (
        db.query(func.count(Account.id))
        .filter(
            Account.trial_used_at.isnot(None),
            Account.subscription_tier == "pro",
        )
        .scalar()
        or 0
    )
    conversion_rate = round(trials_converted / trials_started, 4) if trials_started else 0.0

    # Churn over the trailing window, from the event log.
    cancellations = (
        db.query(func.count(SubscriptionHistory.id))
        .filter(
            SubscriptionHistory.action == "cancelled",
            SubscriptionHistory.created_at > churn_cutoff,
        )
        .scalar()
        or 0
    )
    # Denominator: the recurring base that was exposed to churning this
    # window (survivors + those who left). Never divide by zero.
    churn_base = pro_recurring + cancellations
    churn_rate = round(cancellations / churn_base, 4) if churn_base else 0.0

    new_signups_7d = (
        db.query(func.count(Account.id))
        .filter(Account.created_at > now - timedelta(days=7))
        .scalar()
        or 0
    )
    new_signups_30d = (
        db.query(func.count(Account.id))
        .filter(Account.created_at > now - timedelta(days=30))
        .scalar()
        or 0
    )

    mrr = pro_recurring * MONTHLY_PRICE_INR

    return {
        # --- account mix (snapshot) ---
        "total_accounts": total,
        "free": free_count,
        "trial_active": trial_active,
        # `pro` = every effective paying/comped Pro account, kept for
        # backward compatibility with the existing panel + tests.
        "pro": pro_total,
        "pro_recurring": pro_recurring,
        "pro_lifetime": lifetime_paid,
        "pro_comp": pro_comp,
        # --- revenue ---
        "monthly_price_inr": MONTHLY_PRICE_INR,
        "mrr_inr": mrr,
        "arr_inr": mrr * 12,
        "lifetime_price_inr": LIFETIME_PRICE_INR,
        "lifetime_revenue_inr": lifetime_paid * LIFETIME_PRICE_INR,
        "mrr_basis": "recurring Pro at the monthly headline price; excludes lifetime and comps",
        # --- trial conversion ---
        "trials_started": trials_started,
        "trials_converted": trials_converted,
        "trial_conversion_rate": conversion_rate,
        # --- churn (trailing 30d) ---
        "churn_window_days": _CHURN_WINDOW_DAYS,
        "cancellations_recent": cancellations,
        "churn_base": churn_base,
        "churn_rate": churn_rate,
        # --- growth ---
        "new_signups_7d": new_signups_7d,
        "new_signups_30d": new_signups_30d,
        "signups_trend": _signups_trend(db, now),
        # --- ops ---
        "kill_switch": _kill_switch_on(),
    }
