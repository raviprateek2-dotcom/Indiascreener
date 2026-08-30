"""
Razorpay client wrapper — Prompt 21 monetization.

When RAZORPAY_KEY_ID is unset (local dev, CI), every public function
logs a warning and returns None so callers degrade gracefully. Same
pattern as app/services/email.py.
"""

from __future__ import annotations

import hashlib
import hmac
import logging
from typing import Any

import redis as redis_lib

from app.core.config import settings

logger = logging.getLogger(__name__)

_client: Any | None = None


class PaymentKillSwitchError(Exception):
    pass


def _get_client() -> Any | None:
    global _client
    if _client is not None:
        return _client
    if not settings.razorpay_key_id or not settings.razorpay_key_secret:
        return None
    import razorpay

    _client = razorpay.Client(auth=(settings.razorpay_key_id, settings.razorpay_key_secret))
    return _client


def _check_kill_switch() -> None:
    r = redis_lib.from_url(settings.redis_url)
    if r.get("payments:kill_switch") == b"1":
        raise PaymentKillSwitchError("New subscriptions are temporarily disabled")


# Recurring billing cycles -> (settings attr holding the Razorpay plan id,
# total_count). total_count is chosen so every cycle bills for ~10 years before
# Razorpay auto-ends the subscription. "lifetime" is NOT here: it's a one-time
# Order, not a subscription (see create_lifetime_order).
CYCLE_PLANS: dict[str, tuple[str, int]] = {
    "monthly": ("razorpay_plan_id", 120),
    "semi_annual": ("razorpay_plan_id_semi_annual", 20),
    "annual": ("razorpay_plan_id_annual", 10),
}

# One-time Founding-Member price. Server-side source of truth — the amount is
# NEVER taken from the client. In paise.
LIFETIME_PRICE_PAISE = 1_100_000  # ₹11,000

# Headline recurring price (monthly), in rupees. The authoritative amount a
# monthly subscriber is billed lives in the Razorpay plan, but revenue
# reporting needs a rupee figure without a Razorpay round-trip, so it is
# mirrored here as the single source of truth for MRR maths.
MONTHLY_PRICE_INR = 299
LIFETIME_PRICE_INR = LIFETIME_PRICE_PAISE // 100  # ₹11,000


def create_subscription(account: Any, cycle: str = "monthly") -> dict | None:
    """Create a Razorpay subscription for the given billing cycle.

    Returns {"subscription_id": ..., "razorpay_key_id": ...} on success, or
    None if Razorpay / the cycle's plan is unconfigured.
    """
    _check_kill_switch()
    client = _get_client()
    if client is None:
        logger.warning("Razorpay not configured — skipping subscription creation")
        return None

    plan_setting, total_count = CYCLE_PLANS.get(cycle, CYCLE_PLANS["monthly"])
    plan_id = getattr(settings, plan_setting, None)
    if not plan_id:
        logger.warning("%s not set — cannot create %s subscription", plan_setting.upper(), cycle)
        return None

    data: dict[str, Any] = {"plan_id": plan_id, "total_count": total_count, "quantity": 1}
    if account.razorpay_customer_id:
        data["customer_id"] = account.razorpay_customer_id
    if account.email:
        data["notes"] = {"email": account.email, "cycle": cycle}

    sub = client.subscription.create(data)
    return {"subscription_id": sub["id"], "razorpay_key_id": settings.razorpay_key_id}


def create_lifetime_order(account: Any) -> dict | None:
    """Create a one-time Razorpay Order for the Lifetime (Founding Member) tier.
    Returns {order_id, amount, currency, razorpay_key_id} or None if
    unconfigured. The amount is fixed server-side (LIFETIME_PRICE_PAISE)."""
    _check_kill_switch()
    client = _get_client()
    if client is None:
        logger.warning("Razorpay not configured — skipping lifetime order")
        return None

    order = client.order.create(
        {
            "amount": LIFETIME_PRICE_PAISE,
            "currency": "INR",
            "notes": {"email": account.email or "", "tier": "lifetime"},
        }
    )
    return {
        "order_id": order["id"],
        "amount": LIFETIME_PRICE_PAISE,
        "currency": "INR",
        "razorpay_key_id": settings.razorpay_key_id,
    }


def verify_payment_signature(order_id: str, payment_id: str, signature: str) -> bool:
    """Verify a Razorpay Checkout success callback for a one-time Order:
    HMAC_SHA256(order_id|payment_id, key_secret) == signature."""
    if not settings.razorpay_key_secret:
        logger.warning("RAZORPAY_KEY_SECRET not set — rejecting payment verification")
        return False
    expected = hmac.new(
        settings.razorpay_key_secret.encode(),
        f"{order_id}|{payment_id}".encode(),
        hashlib.sha256,
    ).hexdigest()
    return hmac.compare_digest(expected, signature)


def cancel_subscription(razorpay_subscription_id: str) -> dict | None:
    """Cancel a Razorpay subscription at period end."""
    client = _get_client()
    if client is None:
        logger.warning("Razorpay not configured — skipping cancellation")
        return None
    return client.subscription.cancel(razorpay_subscription_id, {"cancel_at_cycle_end": 1})


def verify_webhook_signature(body: bytes, signature: str) -> bool:
    if not settings.razorpay_webhook_secret:
        logger.warning("RAZORPAY_WEBHOOK_SECRET not set — rejecting webhook")
        return False
    expected = hmac.new(
        settings.razorpay_webhook_secret.encode(),
        body,
        hashlib.sha256,
    ).hexdigest()
    return hmac.compare_digest(expected, signature)
