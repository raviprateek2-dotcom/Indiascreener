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


def create_subscription(account: Any) -> dict | None:
    """Create a Razorpay subscription for the given account.

    Returns {"subscription_id": ..., "razorpay_key_id": ...} on success,
    or None if Razorpay is unconfigured.
    """
    _check_kill_switch()
    client = _get_client()
    if client is None:
        logger.warning("Razorpay not configured — skipping subscription creation")
        return None
    if not settings.razorpay_plan_id:
        logger.warning("RAZORPAY_PLAN_ID not set — cannot create subscription")
        return None

    data: dict[str, Any] = {
        "plan_id": settings.razorpay_plan_id,
        "total_count": 120,
        "quantity": 1,
    }

    if account.razorpay_customer_id:
        data["customer_id"] = account.razorpay_customer_id

    if account.email:
        data["notes"] = {"email": account.email}

    sub = client.subscription.create(data)
    return {
        "subscription_id": sub["id"],
        "razorpay_key_id": settings.razorpay_key_id,
    }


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
