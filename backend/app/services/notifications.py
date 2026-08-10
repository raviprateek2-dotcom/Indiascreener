"""
In-app notification centre -- BUILD_PLAN_V2 Prompt 20.

Unconditional for every user, unlike the alert channel toggles
(notify_email/notify_push): free, requires no setup, and can't create
the kind of unwanted noise an unrequested email or push notification
could. See app/services/alerts.py's module docstring for the full
"one should_notify decision governs every channel" reasoning -- this
module is the write side of the in-app channel that decision feeds.

Rule 7 (per-user isolation at the query level): every function here
takes `user_id` and filters on it in the query, the same discipline as
alerts.py -- never fetch-then-check.
"""

from __future__ import annotations

import datetime as dt
import uuid as uuid_module

from sqlalchemy.orm import Session

from app.models.users import Notification

LIST_LIMIT = 50


def create_notification(
    db: Session,
    user_id: uuid_module.UUID,
    *,
    title: str,
    body: str,
    kind: str,
    link: str | None = None,
    related_alert_id: uuid_module.UUID | None = None,
    now: dt.datetime | None = None,
) -> Notification:
    """Does not commit -- callers (the alert/digest jobs) batch a whole
    run into one transaction, same as AlertTrigger creation."""
    notification = Notification(
        user_id=user_id,
        title=title,
        body=body,
        link=link,
        kind=kind,
        related_alert_id=related_alert_id,
        created_at=now or dt.datetime.now(dt.UTC),
    )
    db.add(notification)
    return notification


def list_notifications(
    db: Session, user_id: uuid_module.UUID, *, unread_only: bool = False, limit: int = LIST_LIMIT
) -> list[dict]:
    query = db.query(Notification).filter(Notification.user_id == user_id)
    if unread_only:
        query = query.filter(Notification.read_at.is_(None))
    rows = query.order_by(Notification.created_at.desc()).limit(limit).all()
    return [
        {
            "id": str(row.id),
            "title": row.title,
            "body": row.body,
            "link": row.link,
            "kind": row.kind,
            "related_alert_id": str(row.related_alert_id) if row.related_alert_id else None,
            "read_at": row.read_at.isoformat() if row.read_at else None,
            "created_at": row.created_at.isoformat(),
        }
        for row in rows
    ]


def unread_count(db: Session, user_id: uuid_module.UUID) -> int:
    return (
        db.query(Notification)
        .filter(Notification.user_id == user_id, Notification.read_at.is_(None))
        .count()
    )


def mark_read(db: Session, user_id: uuid_module.UUID, notification_id: uuid_module.UUID) -> bool:
    """False when the notification doesn't exist or belongs to someone
    else -- same "not found or not yours, indistinguishable" answer as
    alerts.py's delete_alert. Idempotent: marking an already-read
    notification read again still returns True."""
    notification = (
        db.query(Notification)
        .filter(Notification.id == notification_id, Notification.user_id == user_id)
        .first()
    )
    if notification is None:
        return False
    if notification.read_at is None:
        notification.read_at = dt.datetime.now(dt.UTC)
    db.commit()
    return True


def mark_all_read(db: Session, user_id: uuid_module.UUID) -> int:
    """Returns the number of rows actually changed (excludes ones
    already read), so a caller can distinguish "nothing to do" from
    "cleared N"."""
    now = dt.datetime.now(dt.UTC)
    changed = (
        db.query(Notification)
        .filter(Notification.user_id == user_id, Notification.read_at.is_(None))
        .update({"read_at": now}, synchronize_session=False)
    )
    db.commit()
    return changed
