"""
Multi-cycle billing + one-time Lifetime tier.

Covers what's testable without a live Razorpay account: the payment-signature
verification, the price/cycle constants, and the endpoint gating (cycle
validation, and lifetime activation given a valid signature via a monkeypatched
key secret). The full Razorpay Checkout dance itself needs real keys.
"""

from __future__ import annotations

import hashlib
import hmac

from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.cookies import CSRF_COOKIE, CSRF_HEADER
from app.models.users import Account
from app.services.razorpay import (
    CYCLE_PLANS,
    LIFETIME_PRICE_PAISE,
    verify_payment_signature,
)

SIGNUP = {
    "email": "buyer@example.com",
    "password": "correct-horse-battery-staple",
    "consent_given": True,
    "consent_version": "v1",
}


def _signup_verified(client: TestClient, db: Session) -> tuple[Account, str]:
    resp = client.post("/auth/signup", json=SIGNUP)
    assert resp.status_code == 201, resp.text
    account = db.get(Account, resp.json()["id"])
    account.email_verified = True  # checkout requires a verified email
    db.commit()
    return account, client.cookies.get(CSRF_COOKIE)


# --- constants ----------------------------------------------------------------
def test_lifetime_price_is_11000_rupees() -> None:
    assert LIFETIME_PRICE_PAISE == 1_100_000  # ₹11,000 in paise


def test_cycle_plans_cover_the_three_recurring_cycles() -> None:
    assert set(CYCLE_PLANS) == {"monthly", "semi_annual", "annual"}


# --- signature verification ---------------------------------------------------
def test_verify_payment_signature(monkeypatch) -> None:
    monkeypatch.setattr(settings, "razorpay_key_secret", "test-secret")
    order_id, payment_id = "order_abc", "pay_xyz"
    good = hmac.new(b"test-secret", f"{order_id}|{payment_id}".encode(), hashlib.sha256).hexdigest()
    assert verify_payment_signature(order_id, payment_id, good) is True
    assert verify_payment_signature(order_id, payment_id, "tampered") is False


# --- endpoints ----------------------------------------------------------------
def test_checkout_rejects_unknown_cycle(client: TestClient, db: Session) -> None:
    _, csrf = _signup_verified(client, db)
    resp = client.post(
        "/subscription/checkout", json={"cycle": "weekly"}, headers={CSRF_HEADER: csrf}
    )
    assert resp.status_code == 400
    assert "cycle" in resp.json()["detail"].lower()


def test_verify_lifetime_activates_pro_with_valid_signature(
    client: TestClient, db: Session, monkeypatch
) -> None:
    monkeypatch.setattr(settings, "razorpay_key_secret", "test-secret")
    account, csrf = _signup_verified(client, db)
    order_id, payment_id = "order_life", "pay_life"
    sig = hmac.new(b"test-secret", f"{order_id}|{payment_id}".encode(), hashlib.sha256).hexdigest()

    resp = client.post(
        "/subscription/verify-lifetime",
        json={
            "razorpay_order_id": order_id,
            "razorpay_payment_id": payment_id,
            "razorpay_signature": sig,
        },
        headers={CSRF_HEADER: csrf},
    )
    assert resp.status_code == 200, resp.text

    db.refresh(account)
    assert account.subscription_tier == "pro"
    assert account.subscription_expires_at is None  # lifetime -> never expires


def test_verify_lifetime_rejects_bad_signature(
    client: TestClient, db: Session, monkeypatch
) -> None:
    monkeypatch.setattr(settings, "razorpay_key_secret", "test-secret")
    _, csrf = _signup_verified(client, db)
    resp = client.post(
        "/subscription/verify-lifetime",
        json={
            "razorpay_order_id": "o",
            "razorpay_payment_id": "p",
            "razorpay_signature": "forged",
        },
        headers={CSRF_HEADER: csrf},
    )
    assert resp.status_code == 400
