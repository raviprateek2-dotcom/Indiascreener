"""
Subscription management endpoints — Prompt 21 monetization.

Checkout, cancel, reactivate, and status. All gated by
get_current_user (httpOnly cookie auth).
"""

from __future__ import annotations

from datetime import UTC, datetime

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app.api.deps import get_current_user, get_db, verify_csrf
from app.models.payments import SubscriptionHistory
from app.models.users import Account
from app.services.razorpay import (
    CYCLE_PLANS,
    PaymentKillSwitchError,
    cancel_subscription,
    create_lifetime_order,
    create_subscription,
    verify_payment_signature,
)
from app.services.subscription import (
    effective_tier,
    get_limits,
    is_trial_active,
    trial_days_remaining,
)

router = APIRouter(prefix="/subscription", tags=["subscription"])

_VALID_CYCLES = (*CYCLE_PLANS.keys(), "lifetime")


class CheckoutRequest(BaseModel):
    # monthly | semi_annual | annual | lifetime. Defaults to monthly so the
    # existing no-body callers keep working.
    cycle: str = "monthly"


class CheckoutResponse(BaseModel):
    # "subscription" (recurring) or "order" (one-time lifetime).
    mode: str = "subscription"
    razorpay_key_id: str
    subscription_id: str | None = None
    order_id: str | None = None
    amount: int | None = None
    currency: str | None = None


class LifetimeVerifyRequest(BaseModel):
    razorpay_order_id: str
    razorpay_payment_id: str
    razorpay_signature: str


class SubscriptionStatusResponse(BaseModel):
    subscription_tier: str
    effective_tier: str
    is_trial: bool
    trial_days_remaining: int | None
    subscription_expires_at: str | None
    razorpay_subscription_id: str | None
    limits: dict


class MessageResponse(BaseModel):
    message: str


@router.get("/status", response_model=SubscriptionStatusResponse)
def subscription_status(user: Account = Depends(get_current_user)) -> SubscriptionStatusResponse:
    tier = effective_tier(user)
    return SubscriptionStatusResponse(
        subscription_tier=user.subscription_tier,
        effective_tier=tier,
        is_trial=is_trial_active(user),
        trial_days_remaining=trial_days_remaining(user),
        subscription_expires_at=(
            user.subscription_expires_at.isoformat() if user.subscription_expires_at else None
        ),
        razorpay_subscription_id=user.razorpay_subscription_id,
        limits=get_limits(tier),
    )


@router.post("/checkout", response_model=CheckoutResponse, dependencies=[Depends(verify_csrf)])
def checkout(
    body: CheckoutRequest | None = None,
    db: Session = Depends(get_db),
    user: Account = Depends(get_current_user),
) -> CheckoutResponse:
    cycle = (body.cycle if body else "monthly").lower()
    if cycle not in _VALID_CYCLES:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, f"Unknown billing cycle: {cycle!r}")

    # Soft-nag verification everywhere else, but a paid plan must go to a
    # confirmed inbox — receipts, renewal notices and cancellation links all
    # depend on it. (OAuth sign-ins arrive already verified.)
    if not user.email_verified:
        raise HTTPException(
            status.HTTP_403_FORBIDDEN,
            "Please verify your email before subscribing — check your inbox for the link.",
        )

    if (
        effective_tier(user) == "pro"
        and user.subscription_expires_at is None
        and (user.subscription_tier == "pro")
    ):
        # Already on a non-expiring (lifetime / admin) Pro — nothing to buy.
        raise HTTPException(status.HTTP_409_CONFLICT, "You already have lifetime Pro access")

    try:
        if cycle == "lifetime":
            result = create_lifetime_order(user)
        else:
            if user.razorpay_subscription_id:
                raise HTTPException(
                    status.HTTP_409_CONFLICT, "You already have an active Pro subscription"
                )
            result = create_subscription(user, cycle)
    except PaymentKillSwitchError as exc:
        raise HTTPException(
            status.HTTP_503_SERVICE_UNAVAILABLE,
            "New subscriptions are temporarily disabled. Please try again later.",
        ) from exc

    if result is None:
        raise HTTPException(
            status.HTTP_503_SERVICE_UNAVAILABLE, "Payment service is not configured"
        )

    if cycle == "lifetime":
        return CheckoutResponse(
            mode="order",
            razorpay_key_id=result["razorpay_key_id"],
            order_id=result["order_id"],
            amount=result["amount"],
            currency=result["currency"],
        )

    user.razorpay_subscription_id = result["subscription_id"]
    db.commit()
    return CheckoutResponse(
        mode="subscription",
        subscription_id=result["subscription_id"],
        razorpay_key_id=result["razorpay_key_id"],
    )


@router.post(
    "/verify-lifetime", response_model=MessageResponse, dependencies=[Depends(verify_csrf)]
)
def verify_lifetime(
    body: LifetimeVerifyRequest,
    db: Session = Depends(get_db),
    user: Account = Depends(get_current_user),
) -> MessageResponse:
    """Confirm a successful one-time Lifetime payment (Razorpay Checkout
    success callback) and grant non-expiring Pro. The signature proves the
    payment really happened for this order, so the amount can't be tampered."""
    if not verify_payment_signature(
        body.razorpay_order_id, body.razorpay_payment_id, body.razorpay_signature
    ):
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Payment could not be verified")

    old_tier = user.subscription_tier
    user.subscription_tier = "pro"
    user.subscription_expires_at = None  # lifetime -> never expires (see effective_tier)
    # Record the purchase so revenue reporting can tell a *paid* lifetime
    # member apart from an admin-comped "pro forever" account (both look
    # identical on the accounts row: pro + no expiry). action="lifetime".
    db.add(
        SubscriptionHistory(
            user_id=user.id,
            action="lifetime",
            old_tier=old_tier,
            new_tier="pro",
            razorpay_subscription_id=None,
            metadata_json={
                "razorpay_order_id": body.razorpay_order_id,
                "razorpay_payment_id": body.razorpay_payment_id,
            },
            created_at=datetime.now(UTC),
        )
    )
    db.commit()
    return MessageResponse(message="Lifetime Pro activated — welcome, Founding Member!")


@router.post("/cancel", response_model=MessageResponse, dependencies=[Depends(verify_csrf)])
def cancel(
    db: Session = Depends(get_db),
    user: Account = Depends(get_current_user),
) -> MessageResponse:
    if not user.razorpay_subscription_id:
        raise HTTPException(
            status.HTTP_400_BAD_REQUEST,
            "No active subscription to cancel",
        )

    cancel_subscription(user.razorpay_subscription_id)
    return MessageResponse(
        message="Subscription will be cancelled at the end of the current period"
    )


@router.post("/reactivate", response_model=CheckoutResponse, dependencies=[Depends(verify_csrf)])
def reactivate(
    db: Session = Depends(get_db),
    user: Account = Depends(get_current_user),
) -> CheckoutResponse:
    try:
        result = create_subscription(user)
    except PaymentKillSwitchError as exc:
        raise HTTPException(
            status.HTTP_503_SERVICE_UNAVAILABLE,
            "New subscriptions are temporarily disabled. Please try again later.",
        ) from exc

    if result is None:
        raise HTTPException(
            status.HTTP_503_SERVICE_UNAVAILABLE,
            "Payment service is not configured",
        )

    user.razorpay_subscription_id = result["subscription_id"]
    db.commit()

    return CheckoutResponse(
        subscription_id=result["subscription_id"],
        razorpay_key_id=result["razorpay_key_id"],
    )
