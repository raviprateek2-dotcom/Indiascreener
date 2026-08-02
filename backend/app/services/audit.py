"""
Audit logging + suspicious-pattern flagging (login attempts, password
changes). Per the "Log + flag only" scope agreed for this prompt: every
event is written to ops.audit_log, and a threshold breach is queryable
via `recent_failed_login_count` — no notification delivery (email/Slack)
is built here. That's Prompt 9 (monitoring) / Prompt 11 (admin dashboard)
scope, once there's real infrastructure and a UI to surface it through.
"""

from __future__ import annotations

import uuid
from datetime import UTC, datetime, timedelta
from typing import Any

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import settings
from app.models.ops import AuditLog


def record_event(
    db: Session,
    *,
    event_type: str,
    user_id: uuid.UUID | None,
    ip_address: str | None,
    details: dict[str, Any] | None = None,
) -> None:
    db.add(
        AuditLog(
            event_type=event_type,
            user_id=user_id,
            ip_address=ip_address,
            occurred_at=datetime.now(UTC),
            details_json=details,
        )
    )
    db.commit()


def recent_failed_login_count(db: Session, *, ip_address: str | None, email: str) -> int:
    """Count of failed_login events for this email OR this IP within the
    configured window — either one crossing the threshold counts as
    suspicious (a single account being hammered from many IPs, or a
    single IP hammering many accounts, are both the pattern this is meant
    to catch)."""
    window_start = datetime.now(UTC) - timedelta(
        minutes=settings.failed_login_window_minutes
    )
    stmt = select(AuditLog).where(
        AuditLog.event_type == "failed_login",
        AuditLog.occurred_at >= window_start,
    )
    rows = db.execute(stmt).scalars().all()
    matching = [
        row
        for row in rows
        if (row.details_json or {}).get("email") == email
        or (ip_address is not None and row.ip_address == ip_address)
    ]
    return len(matching)


def is_suspicious(db: Session, *, ip_address: str | None, email: str) -> bool:
    return recent_failed_login_count(db, ip_address=ip_address, email=email) >= (
        settings.failed_login_threshold
    )
