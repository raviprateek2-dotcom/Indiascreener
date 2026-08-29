"""
Revenue-ops metrics service — Prompt 23.

These tests run against the shared dev database (the `db` fixture gives
savepoint isolation for *writes*, but pre-existing committed accounts stay
visible), so every assertion is framed as a **delta** against a baseline
snapshot taken before seeding, or as an **internal identity** the payload
must always satisfy (e.g. a rate equals its own numerator/denominator).
That keeps them correct no matter how much seed data is already present.

The honesty invariants under test: MRR must not fold in lifetime/comp
members, and a paid lifetime member must be counted apart from an admin
comp.
"""

from __future__ import annotations

import datetime as dt

from sqlalchemy.orm import Session

from app.models.payments import SubscriptionHistory
from app.models.users import Account
from app.services.razorpay import LIFETIME_PRICE_INR, MONTHLY_PRICE_INR
from app.services.revenue_metrics import compute_revenue_metrics

_NOW = dt.datetime.now(dt.UTC)


def _account(
    db: Session,
    email: str,
    *,
    tier: str = "free",
    expires_at: dt.datetime | None = None,
    trial_used_at: dt.datetime | None = None,
    created_at: dt.datetime | None = None,
) -> Account:
    acct = Account(
        email=email,
        password_hash="x",
        email_verified=True,
        subscription_tier=tier,
        subscription_expires_at=expires_at,
        trial_used_at=trial_used_at,
        created_at=created_at or _NOW,
    )
    db.add(acct)
    db.commit()
    return acct


def _history(db: Session, user_id, action: str, when: dt.datetime) -> None:
    db.add(
        SubscriptionHistory(
            user_id=user_id,
            action=action,
            old_tier="free",
            new_tier="pro",
            created_at=when,
        )
    )
    db.commit()


def test_mrr_counts_only_recurring_pro(db: Session) -> None:
    base = compute_revenue_metrics(db)

    # 2 recurring, 1 paid lifetime, 1 admin comp.
    _account(db, "rec1@x.com", tier="pro", expires_at=_NOW + dt.timedelta(days=30))
    _account(db, "rec2@x.com", tier="pro", expires_at=_NOW + dt.timedelta(days=30))
    life = _account(db, "life@x.com", tier="pro", expires_at=None)
    _history(db, life.id, "lifetime", _NOW - dt.timedelta(days=1))
    _account(db, "comp@x.com", tier="pro", expires_at=None)  # admin comp, no history

    m = compute_revenue_metrics(db)

    assert m["pro_recurring"] - base["pro_recurring"] == 2
    # MRR moves by exactly the two recurring accounts — lifetime + comp add 0.
    assert m["mrr_inr"] - base["mrr_inr"] == 2 * MONTHLY_PRICE_INR
    assert m["arr_inr"] - base["arr_inr"] == 2 * MONTHLY_PRICE_INR * 12
    assert m["pro"] - base["pro"] == 4  # backward-compat: every pro account


def test_paid_lifetime_distinguished_from_admin_comp(db: Session) -> None:
    base = compute_revenue_metrics(db)

    life = _account(db, "founder@x.com", tier="pro", expires_at=None)
    _history(db, life.id, "lifetime", _NOW - dt.timedelta(days=2))
    _account(db, "gifted@x.com", tier="pro", expires_at=None)  # comp

    m = compute_revenue_metrics(db)

    assert m["pro_lifetime"] - base["pro_lifetime"] == 1
    assert m["pro_comp"] - base["pro_comp"] == 1
    assert m["lifetime_revenue_inr"] - base["lifetime_revenue_inr"] == LIFETIME_PRICE_INR


def test_trial_conversion_rate(db: Session) -> None:
    base = compute_revenue_metrics(db)

    for i in range(3):
        _account(db, f"trial{i}@x.com", tier="free", trial_used_at=_NOW - dt.timedelta(days=1))
    _account(
        db,
        "converted@x.com",
        tier="pro",
        expires_at=_NOW + dt.timedelta(days=30),
        trial_used_at=_NOW - dt.timedelta(days=20),
    )

    m = compute_revenue_metrics(db)

    assert m["trials_started"] - base["trials_started"] == 4
    assert m["trials_converted"] - base["trials_converted"] == 1
    # The published rate is exactly its own numerator over denominator.
    assert m["trial_conversion_rate"] == round(m["trials_converted"] / m["trials_started"], 4)


def test_churn_from_recent_cancellations(db: Session) -> None:
    base = compute_revenue_metrics(db)

    rec = _account(db, "still@x.com", tier="pro", expires_at=_NOW + dt.timedelta(days=30))
    gone = _account(db, "left@x.com", tier="free", trial_used_at=_NOW - dt.timedelta(days=90))
    _history(db, gone.id, "cancelled", _NOW - dt.timedelta(days=5))  # inside window
    _history(db, rec.id, "cancelled", _NOW - dt.timedelta(days=200))  # ignored

    m = compute_revenue_metrics(db)

    assert m["cancellations_recent"] - base["cancellations_recent"] == 1
    # churn_rate is always its own numerator over its own base.
    assert m["churn_rate"] == round(m["cancellations_recent"] / m["churn_base"], 4)


def test_signups_trend_is_fixed_length_and_gap_free(db: Session) -> None:
    base = compute_revenue_metrics(db)
    _account(db, "new@x.com", tier="free", created_at=_NOW)

    m = compute_revenue_metrics(db)

    trend = m["signups_trend"]
    assert len(trend) == 8
    assert all("week_start" in pt and "count" in pt for pt in trend)
    # The just-created account lands in the current (last) week bucket.
    assert trend[-1]["count"] - base["signups_trend"][-1]["count"] == 1
    assert m["new_signups_7d"] - base["new_signups_7d"] == 1


def test_rates_are_well_formed(db: Session) -> None:
    m = compute_revenue_metrics(db)

    assert 0.0 <= m["trial_conversion_rate"] <= 1.0
    assert 0.0 <= m["churn_rate"] <= 1.0
    assert m["mrr_inr"] == m["pro_recurring"] * MONTHLY_PRICE_INR
    assert m["arr_inr"] == m["mrr_inr"] * 12
    assert len(m["signups_trend"]) == 8
