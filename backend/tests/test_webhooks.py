"""
Endpoint-level tests for POST /webhooks/razorpay.

Added alongside the fix that moved this route's synchronous DB work
(db.execute/db.add/db.commit) off the event loop into a threadpool (see
PROJECT_AUDIT.md #10) -- these exercise the real route through TestClient,
not just the signature-verification helper already covered by
test_razorpay_service.py, so a regression in how the offloaded DB work
actually runs (wrong session, swallowed exception, etc.) would show up
here.
"""

from __future__ import annotations

import datetime as dt
import hashlib
import hmac
import json
import uuid
from unittest.mock import patch

from fastapi.testclient import TestClient
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import settings
from app.models.payments import RazorpayEvent, SubscriptionHistory
from app.models.users import Account

WEBHOOK_SECRET = "test_webhook_secret_key"


def _make_account(db: Session, razorpay_subscription_id: str) -> Account:
    account = Account(
        id=uuid.uuid4(),
        email=f"webhook-{razorpay_subscription_id}@example.com",
        password_hash="fakehash",
        is_active=True,
        subscription_tier="free",
        razorpay_subscription_id=razorpay_subscription_id,
        created_at=dt.datetime.now(dt.UTC),
    )
    db.add(account)
    db.commit()
    return account


def _sign(body: bytes) -> str:
    return hmac.new(WEBHOOK_SECRET.encode(), body, hashlib.sha256).hexdigest()


def _post_webhook(client: TestClient, payload: dict) -> object:
    body = json.dumps(payload).encode()
    with patch.object(settings, "razorpay_webhook_secret", WEBHOOK_SECRET):
        return client.post(
            "/webhooks/razorpay",
            content=body,
            headers={
                "X-Razorpay-Signature": _sign(body),
                "Content-Type": "application/json",
            },
        )


def test_rejects_invalid_signature(client: TestClient) -> None:
    resp = client.post(
        "/webhooks/razorpay",
        content=b'{"event_id": "evt_1", "event": "subscription.activated"}',
        headers={"X-Razorpay-Signature": "not-a-real-signature"},
    )
    assert resp.status_code == 400


def test_processes_subscription_activated_and_persists_event(
    client: TestClient, db: Session
) -> None:
    account = _make_account(db, "sub_test_activated")
    payload = {
        "event_id": "evt_activated_1",
        "event": "subscription.activated",
        "payload": {"subscription": {"entity": {"id": "sub_test_activated"}}},
    }

    resp = _post_webhook(client, payload)

    assert resp.status_code == 200
    assert resp.json() == {"status": "processed"}

    db.refresh(account)
    assert account.subscription_tier == "pro"

    event = db.execute(
        select(RazorpayEvent).where(RazorpayEvent.razorpay_event_id == "evt_activated_1")
    ).scalar_one_or_none()
    assert event is not None
    assert event.event_type == "subscription.activated"

    history = db.execute(
        select(SubscriptionHistory).where(SubscriptionHistory.user_id == account.id)
    ).scalar_one_or_none()
    assert history is not None
    assert history.action == "activated"


def test_duplicate_event_id_is_idempotent(client: TestClient, db: Session) -> None:
    account = _make_account(db, "sub_test_dup")
    payload = {
        "event_id": "evt_dup_1",
        "event": "subscription.activated",
        "payload": {"subscription": {"entity": {"id": "sub_test_dup"}}},
    }

    first = _post_webhook(client, payload)
    second = _post_webhook(client, payload)

    assert first.status_code == 200
    assert first.json() == {"status": "processed"}
    assert second.status_code == 200
    assert second.json() == {"status": "already_processed"}

    db.refresh(account)
    # Only one SubscriptionHistory row -- the duplicate must not re-process.
    count = (
        db.execute(select(SubscriptionHistory).where(SubscriptionHistory.user_id == account.id))
        .scalars()
        .all()
    )
    assert len(count) == 1
