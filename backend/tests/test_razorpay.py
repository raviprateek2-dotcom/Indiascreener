"""
Razorpay integration tests — webhook signature verification,
idempotency, event handling, and subscription endpoints.
"""

from __future__ import annotations

import json
import uuid
from datetime import UTC, datetime, timedelta
from unittest.mock import patch

from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.models.users import Account


def _make_webhook_payload(
    event_type: str,
    event_id: str | None = None,
    razorpay_sub_id: str = "sub_test_456",
    current_end: int | None = None,
) -> dict:
    if event_id is None:
        event_id = f"evt_{uuid.uuid4().hex[:12]}"
    if current_end is None:
        current_end = int((datetime.now(UTC) + timedelta(days=30)).timestamp())
    return {
        "event_id": event_id,
        "event": event_type,
        "payload": {
            "subscription": {
                "entity": {
                    "id": razorpay_sub_id,
                    "current_end": current_end,
                }
            }
        },
    }


def _post_webhook(client: TestClient, payload: dict) -> object:
    body = json.dumps(payload).encode()
    with patch("app.api.routers.webhooks.verify_webhook_signature", return_value=True):
        return client.post(
            "/webhooks/razorpay",
            content=body,
            headers={"X-Razorpay-Signature": "sig", "Content-Type": "application/json"},
        )


class TestWebhookSignature:
    def test_invalid_signature_rejected(self, client: TestClient) -> None:
        payload = _make_webhook_payload("subscription.activated")
        body = json.dumps(payload).encode()
        with patch("app.api.routers.webhooks.verify_webhook_signature", return_value=False):
            resp = client.post(
                "/webhooks/razorpay",
                content=body,
                headers={"X-Razorpay-Signature": "bad", "Content-Type": "application/json"},
            )
        assert resp.status_code == 400

    def test_valid_signature_accepted(self, client: TestClient, db: Session) -> None:
        payload = _make_webhook_payload("unknown.event")
        resp = _post_webhook(client, payload)
        assert resp.status_code == 200
        assert resp.json()["status"] == "processed"


class TestWebhookIdempotency:
    def test_duplicate_event_returns_already_processed(
        self, client: TestClient, db: Session
    ) -> None:
        fixed_id = f"evt_dup_{uuid.uuid4().hex[:8]}"
        payload = _make_webhook_payload("subscription.activated", event_id=fixed_id)

        resp1 = _post_webhook(client, payload)
        assert resp1.status_code == 200
        assert resp1.json()["status"] == "processed"

        resp2 = _post_webhook(client, payload)
        assert resp2.status_code == 200
        assert resp2.json()["status"] == "already_processed"


def _setup_user(client: TestClient, db: Session, sub_id: str) -> Account:
    email = f"wh-{sub_id}@example.com"
    resp = client.post(
        "/auth/signup",
        json={
            "email": email,
            "password": "correct-horse-battery-staple",
            "consent_given": True,
            "consent_version": "v1",
        },
    )
    assert resp.status_code == 201
    account = db.query(Account).filter(Account.email == email).one()
    account.razorpay_subscription_id = sub_id
    db.commit()
    return account


class TestWebhookEventHandlers:
    def test_subscription_activated_sets_pro(self, client: TestClient, db: Session) -> None:
        sub_id = f"sub_act_{uuid.uuid4().hex[:6]}"
        account = _setup_user(client, db, sub_id)
        assert account.subscription_tier == "free"

        payload = _make_webhook_payload("subscription.activated", razorpay_sub_id=sub_id)
        resp = _post_webhook(client, payload)
        assert resp.status_code == 200

        db.refresh(account)
        assert account.subscription_tier == "pro"
        assert account.subscription_expires_at is not None

    def test_subscription_charged_extends_expiry(self, client: TestClient, db: Session) -> None:
        sub_id = f"sub_chg_{uuid.uuid4().hex[:6]}"
        account = _setup_user(client, db, sub_id)
        account.subscription_tier = "pro"
        old_expiry = datetime(2026, 8, 1, tzinfo=UTC)
        account.subscription_expires_at = old_expiry
        db.commit()

        new_end = int(datetime(2026, 9, 15, tzinfo=UTC).timestamp())
        payload = _make_webhook_payload(
            "subscription.charged",
            razorpay_sub_id=sub_id,
            current_end=new_end,
        )
        resp = _post_webhook(client, payload)
        assert resp.status_code == 200

        db.refresh(account)
        assert account.subscription_expires_at > old_expiry

    def test_subscription_cancelled_keeps_tier(self, client: TestClient, db: Session) -> None:
        sub_id = f"sub_can_{uuid.uuid4().hex[:6]}"
        account = _setup_user(client, db, sub_id)
        account.subscription_tier = "pro"
        account.subscription_expires_at = datetime.now(UTC) + timedelta(days=15)
        db.commit()

        payload = _make_webhook_payload("subscription.cancelled", razorpay_sub_id=sub_id)
        resp = _post_webhook(client, payload)
        assert resp.status_code == 200

        db.refresh(account)
        assert account.subscription_tier == "pro"

    def test_payment_failed_logs_without_changing_tier(
        self, client: TestClient, db: Session
    ) -> None:
        sub_id = f"sub_pf_{uuid.uuid4().hex[:6]}"
        account = _setup_user(client, db, sub_id)
        account.subscription_tier = "pro"
        db.commit()

        payload = _make_webhook_payload("payment.failed", razorpay_sub_id=sub_id)
        resp = _post_webhook(client, payload)
        assert resp.status_code == 200

        db.refresh(account)
        assert account.subscription_tier == "pro"


class TestSubscriptionEndpoints:
    def test_status_requires_auth(self, client: TestClient) -> None:
        resp = client.get("/subscription/status")
        assert resp.status_code == 401

    def test_status_returns_trial_info(self, pro_client: TestClient) -> None:
        resp = pro_client.get("/subscription/status")
        assert resp.status_code == 200
        body = resp.json()
        assert "effective_tier" in body
        assert "limits" in body
        assert "is_trial" in body

    def test_checkout_requires_auth(self, client: TestClient) -> None:
        resp = client.post("/subscription/checkout")
        assert resp.status_code in (401, 403)

    def test_checkout_fails_gracefully_without_razorpay_config(
        self, client: TestClient, db: Session
    ) -> None:
        from app.core.cookies import CSRF_HEADER
        from app.models.users import Account

        # A user eligible to actually subscribe: signed in, email verified
        # (checkout hard-gates on a confirmed inbox), and NOT already
        # non-expiring Pro (which checkout 409s as "you already have lifetime
        # Pro"). A fresh free account with a verified email is exactly that,
        # so the request reaches the razorpay-unconfigured path this test
        # exercises instead of tripping an earlier guard.
        resp = client.post(
            "/auth/signup",
            json={
                "email": "checkout-503@example.com",
                "password": "correct-horse-battery-staple",
                "consent_given": True,
                "consent_version": "v1",
            },
        )
        assert resp.status_code == 201, resp.text
        account = db.query(Account).filter(Account.email == "checkout-503@example.com").one()
        account.email_verified = True
        db.commit()

        csrf_val = client.cookies.get("csrf_token", "test-csrf")
        client.headers.update({CSRF_HEADER: csrf_val})

        with patch("app.api.routers.subscription.create_subscription", return_value=None):
            resp = client.post("/subscription/checkout")
        assert resp.status_code == 503

    def test_cancel_requires_auth(self, client: TestClient) -> None:
        resp = client.post("/subscription/cancel")
        assert resp.status_code in (401, 403)
