"""
DPDP Act data export: a user can request everything tied to their account
as a structured export. Runs synchronously for now — there's no
background job queue yet (that infrastructure lands in Prompt 3 for
ingestion; reusing it for export/deletion is a reasonable future
improvement, not required for this prompt's scope). Engineering
scaffolding only; see docs/BUILD_PLAN.md's closing section on DPDP legal
review.
"""

from __future__ import annotations

import json
import uuid
from collections.abc import Sequence
from datetime import date, datetime
from decimal import Decimal
from typing import Any

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.portfolio import Transaction
from app.models.users import (
    Account,
    Alert,
    AlertTrigger,
    LearningProgress,
    Notification,
    PushSubscription,
    Screen,
    WatchlistItem,
)


def _json_default(value: Any) -> Any:
    if isinstance(value, datetime | date):
        return value.isoformat()
    if isinstance(value, uuid.UUID):
        return str(value)
    if isinstance(value, Decimal):
        return float(value)
    raise TypeError(f"Object of type {type(value).__name__} is not JSON serializable")


def _rows_as_dicts(rows: Sequence[Any], exclude: set[str]) -> list[dict[str, Any]]:
    return [
        {c.name: getattr(row, c.name) for c in row.__table__.columns if c.name not in exclude}
        for row in rows
    ]


def build_export(db: Session, account: Account) -> dict[str, Any]:
    """Returns a JSON-serializable dict with everything tied to this
    account across every table that references user_id."""
    watchlist = (
        db.execute(select(WatchlistItem).where(WatchlistItem.user_id == account.id)).scalars().all()
    )
    alerts = db.execute(select(Alert).where(Alert.user_id == account.id)).scalars().all()
    alert_ids = [a.id for a in alerts]
    alert_triggers = (
        db.execute(select(AlertTrigger).where(AlertTrigger.alert_id.in_(alert_ids))).scalars().all()
        if alert_ids
        else []
    )
    screens = db.execute(select(Screen).where(Screen.user_id == account.id)).scalars().all()
    learning_progress = (
        db.execute(select(LearningProgress).where(LearningProgress.user_id == account.id))
        .scalars()
        .all()
    )
    transactions = (
        db.execute(select(Transaction).where(Transaction.user_id == account.id)).scalars().all()
    )
    # Prompt 20 added these two tables and this function was never
    # retrofitted -- a real gap found while building the self-service
    # DPDP UI: a user's own export was incomplete relative to what
    # actually exists about them.
    notifications = (
        db.execute(select(Notification).where(Notification.user_id == account.id)).scalars().all()
    )
    push_subscriptions = (
        db.execute(select(PushSubscription).where(PushSubscription.user_id == account.id))
        .scalars()
        .all()
    )

    return {
        "account": {
            "id": str(account.id),
            "email": account.email,
            "created_at": account.created_at.isoformat(),
            "email_verified": account.email_verified,
            "consent_given_at": (
                account.consent_given_at.isoformat() if account.consent_given_at else None
            ),
            "consent_version": account.consent_version,
            # password_hash intentionally excluded — exporting it serves
            # no purpose for the user and would be a needless liability.
        },
        "watchlist_items": _rows_as_dicts(watchlist, exclude={"user_id"}),
        "alerts": _rows_as_dicts(alerts, exclude={"user_id"}),
        "alert_triggers": _rows_as_dicts(alert_triggers, exclude=set()),
        "screens": _rows_as_dicts(screens, exclude={"user_id"}),
        "learning_progress": _rows_as_dicts(learning_progress, exclude={"user_id"}),
        # Current holdings, cost basis, XIRR, and realized gains are all
        # computed from this ledger (app/services/portfolio.py), not
        # stored separately -- the raw transactions below are the
        # complete record; there's no second table of derived figures to
        # also export.
        "portfolio_transactions": _rows_as_dicts(transactions, exclude={"user_id"}),
        "notifications": _rows_as_dicts(notifications, exclude={"user_id"}),
        # p256dh_key/auth_key excluded the same way password_hash is
        # excluded from "account" above -- push encryption keys aren't
        # personal data the user benefits from seeing back, and
        # exporting them needlessly duplicates a secret into a
        # downloadable file.
        "push_subscriptions": _rows_as_dicts(
            push_subscriptions, exclude={"user_id", "p256dh_key", "auth_key"}
        ),
    }


def build_export_json(db: Session, account: Account) -> str:
    return json.dumps(build_export(db, account), default=_json_default, indent=2)
