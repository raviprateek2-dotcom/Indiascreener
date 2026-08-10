"""
Web push -- BUILD_PLAN_V2 Prompt 20.

Optional, same posture as email.py: if VAPID keys aren't configured
(app.core.config.settings.vapid_public_key/vapid_private_key), sending
falls back to a logged no-op rather than raising, so local dev isn't
blocked on generating a real keypair. Subscribing/unsubscribing still
work regardless -- only the send path is gated.

Sending is real network I/O (a POST to the browser's push service), so
it's only ever called from the worker jobs (alert evaluation, daily
digest) -- never from a live request path, same as every other outbound
network call in this codebase (CLAUDE.md rule 5's IndianAPI-specific
reasoning, generalised).

A 404 or 410 response from the push service means the subscription is
gone for good (browser uninstalled, permission revoked, endpoint
expired) -- both are treated as "delete this row," not just 410 as the
spec technically defines, since some push services 404 instead. Any
other error code (network blip, 5xx) is transient and must NOT delete a
real subscription on one failed attempt.
"""

from __future__ import annotations

import datetime as dt
import json
import logging
import uuid as uuid_module

from pywebpush import WebPushException, webpush
from sqlalchemy.orm import Session

from app.core.config import settings
from app.models.users import PushSubscription

logger = logging.getLogger("app.push")

# The push protocol caps payload size around ~4KB -- keep well under it.
MAX_BODY_LENGTH = 500


def is_configured() -> bool:
    return bool(settings.vapid_public_key and settings.vapid_private_key)


def create_subscription(
    db: Session,
    user_id: uuid_module.UUID,
    *,
    endpoint: str,
    p256dh_key: str,
    auth_key: str,
    user_agent: str | None,
    now: dt.datetime | None = None,
) -> PushSubscription:
    """
    Upserts by endpoint (globally unique -- see the model docstring): a
    browser that re-subscribes (e.g. after clearing site data) sends
    the same or a new endpoint, and either way this must not violate
    the unique constraint or silently duplicate. Does not commit.
    """
    existing = db.query(PushSubscription).filter(PushSubscription.endpoint == endpoint).first()
    if existing is not None:
        existing.user_id = user_id
        existing.p256dh_key = p256dh_key
        existing.auth_key = auth_key
        existing.user_agent = user_agent
        return existing

    subscription = PushSubscription(
        user_id=user_id,
        endpoint=endpoint,
        p256dh_key=p256dh_key,
        auth_key=auth_key,
        user_agent=user_agent,
        created_at=now or dt.datetime.now(dt.UTC),
    )
    db.add(subscription)
    return subscription


def delete_subscription(db: Session, user_id: uuid_module.UUID, endpoint: str) -> bool:
    """False when no matching subscription exists for this user --
    same "nothing to do" posture as alerts.py's delete_alert."""
    deleted = (
        db.query(PushSubscription)
        .filter(PushSubscription.user_id == user_id, PushSubscription.endpoint == endpoint)
        .delete(synchronize_session=False)
    )
    db.commit()
    return deleted > 0


def send_push(
    db: Session, subscription: PushSubscription, *, title: str, body: str, link: str | None
) -> bool:
    """
    Returns whether the send succeeded. Deletes the subscription row
    (commits immediately, independent of the caller's own transaction)
    on a 404/410 -- gone for good. Any other failure is logged and left
    alone; a transient error must not delete a live subscription.
    """
    if not is_configured():
        logger.info("web push not configured (no VAPID keys) -- skipping send")
        return False

    payload = {
        "title": title,
        "body": body[:MAX_BODY_LENGTH],
        # "url", not "link" -- matches the existing service worker's own
        # contract (frontend/public/sw.js's push listener reads
        # payload.url for the notificationclick target), shipped since
        # Prompt 12. This is the receiving end of an already-fixed
        # interface, not a new one to design.
        "url": link or settings.frontend_base_url,
    }
    try:
        webpush(
            subscription_info={
                "endpoint": subscription.endpoint,
                "keys": {"p256dh": subscription.p256dh_key, "auth": subscription.auth_key},
            },
            data=json.dumps(payload),
            vapid_private_key=settings.vapid_private_key,
            vapid_claims={"sub": settings.vapid_subject},
        )
        return True
    except WebPushException as exc:
        # Captured before any delete/commit below: db.commit() expires
        # every attribute on `subscription` (default expire_on_commit),
        # and the delete below is synchronize_session=False (the ORM
        # identity map isn't told the row is gone) -- so accessing
        # subscription.id *after* the commit would force SQLAlchemy to
        # try refreshing an expired attribute on a row that's actually
        # been deleted, raising ObjectDeletedError instead of just
        # giving back the id it already knew.
        subscription_id = subscription.id
        status_code = exc.response.status_code if exc.response is not None else None
        if status_code in (404, 410):
            db.query(PushSubscription).filter(PushSubscription.id == subscription_id).delete(
                synchronize_session=False
            )
            db.commit()
            logger.info("push subscription %s gone (%s), removed", subscription_id, status_code)
        else:
            logger.warning("push send failed for subscription %s: %s", subscription_id, exc)
        return False
