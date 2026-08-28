"""
Subscription management endpoints — Prompt 21 monetization.

Checkout, cancel, reactivate, and status. All gated by
get_current_user (httpOnly cookie auth).
"""

from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app.api.deps import get_current_user, get_db, verify_csrf
from app.models.users import Account
from app.services.razorpay import PaymentKillSwitchError, cancel_subscription, create_subscription
from app.services.subscription import (
    effective_tier,
    get_limits,
    is_trial_active,
    trial_days_remaining,
)

router = APIRouter(prefix="/subscription", tags=["subscription"])


class CheckoutResponse(BaseModel):
    subscription_id: str
    razorpay_key_id: str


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
    db: Session = Depends(get_db),
    user: Account = Depends(get_current_user),
) -> CheckoutResponse:
    # Soft-nag verification everywhere else, but a paid subscription must go to
    # a confirmed inbox — receipts, renewal notices and cancellation links all
    # depend on it. (OAuth sign-ins arrive already verified.)
    if not user.email_verified:
        raise HTTPException(
            status.HTTP_403_FORBIDDEN,
            "Please verify your email before subscribing — check your inbox for the link.",
        )

    if user.subscription_tier == "pro" and user.razorpay_subscription_id:
        raise HTTPException(
            status.HTTP_409_CONFLICT,
            "You already have an active Pro subscription",
        )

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
