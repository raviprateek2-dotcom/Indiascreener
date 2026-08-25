"""
Razorpay webhook handler — Prompt 21 monetization.

This endpoint is called directly by Razorpay (not through the Next.js
proxy). NO auth dependency — authentication is via HMAC signature
verification on the raw request body.

Idempotency: each event is looked up by razorpay_event_id before
processing. Duplicate events return 200 immediately.
"""

from __future__ import annotations

import json
import logging
from datetime import UTC, datetime

from fastapi import APIRouter, Depends, HTTPException, Request, status
from sqlalchemy import select
from sqlalchemy.orm import Session
from starlette.concurrency import run_in_threadpool

from app.api.deps import get_db
from app.models.payments import RazorpayEvent, SubscriptionHistory
from app.models.users import Account
from app.services.razorpay import verify_webhook_signature

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/webhooks", tags=["webhooks"])


@router.post("/razorpay")
async def razorpay_webhook(request: Request, db: Session = Depends(get_db)) -> dict:
    body = await request.body()
    signature = request.headers.get("X-Razorpay-Signature", "")

    if not verify_webhook_signature(body, signature):
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Invalid webhook signature")

    payload = json.loads(body)
    event_id = payload.get("event_id") or payload.get("id", "")
    event_type = payload.get("event", "")

    if not event_id:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Missing event_id")

    # get_db's Session is a synchronous SQLAlchemy engine -- calling it
    # directly here (in an async def route, which FastAPI runs on the
    # event loop rather than in a threadpool) would block every other
    # concurrent request for the duration of each DB call. Offloaded to a
    # thread so only `await request.body()` above stays on the loop.
    return await run_in_threadpool(_process_event, db, event_id, event_type, payload)


def _process_event(db: Session, event_id: str, event_type: str, payload: dict) -> dict:
    existing = db.execute(
        select(RazorpayEvent).where(RazorpayEvent.razorpay_event_id == event_id)
    ).scalar_one_or_none()

    if existing is not None:
        return {"status": "already_processed"}

    now = datetime.now(UTC)
    db.add(
        RazorpayEvent(
            razorpay_event_id=event_id,
            event_type=event_type,
            payload=payload,
            processed_at=now,
            created_at=now,
        )
    )

    _handle_event(db, event_type, payload, now)
    db.commit()
    return {"status": "processed"}


def _handle_event(db: Session, event_type: str, payload: dict, now: datetime) -> None:
    handlers = {
        "subscription.activated": _handle_subscription_activated,
        "subscription.charged": _handle_subscription_charged,
        "subscription.cancelled": _handle_subscription_cancelled,
        "payment.failed": _handle_payment_failed,
    }
    handler = handlers.get(event_type)
    if handler is None:
        logger.info("Unhandled webhook event type: %s", event_type)
        return
    handler(db, payload, now)


def _find_account_by_subscription_id(db: Session, payload: dict) -> Account | None:
    sub_entity = payload.get("payload", {}).get("subscription", {}).get("entity", {})
    razorpay_sub_id = sub_entity.get("id")
    if not razorpay_sub_id:
        logger.warning("No subscription id in webhook payload")
        return None

    account = db.execute(
        select(Account).where(Account.razorpay_subscription_id == razorpay_sub_id)
    ).scalar_one_or_none()

    if account is None:
        logger.warning("No account found for razorpay_subscription_id=%s", razorpay_sub_id)
    return account


def _record_history(
    db: Session,
    account: Account,
    action: str,
    old_tier: str,
    new_tier: str,
    razorpay_subscription_id: str | None,
    now: datetime,
) -> None:
    db.add(
        SubscriptionHistory(
            user_id=account.id,
            action=action,
            old_tier=old_tier,
            new_tier=new_tier,
            razorpay_subscription_id=razorpay_subscription_id,
            created_at=now,
        )
    )


def _parse_period_end(payload: dict) -> datetime | None:
    sub_entity = payload.get("payload", {}).get("subscription", {}).get("entity", {})
    ts = sub_entity.get("current_end")
    if ts:
        return datetime.fromtimestamp(ts, tz=UTC)
    return None


def _handle_subscription_activated(db: Session, payload: dict, now: datetime) -> None:
    account = _find_account_by_subscription_id(db, payload)
    if account is None:
        return
    old_tier = account.subscription_tier
    account.subscription_tier = "pro"
    account.subscription_expires_at = _parse_period_end(payload)
    _record_history(
        db, account, "activated", old_tier, "pro", account.razorpay_subscription_id, now
    )
    logger.info("Subscription activated for user %s", account.id)


def _handle_subscription_charged(db: Session, payload: dict, now: datetime) -> None:
    account = _find_account_by_subscription_id(db, payload)
    if account is None:
        return
    account.subscription_expires_at = _parse_period_end(payload)
    _record_history(
        db,
        account,
        "charged",
        account.subscription_tier,
        account.subscription_tier,
        account.razorpay_subscription_id,
        now,
    )
    logger.info(
        "Subscription charged for user %s, extended to %s",
        account.id,
        account.subscription_expires_at,
    )


def _handle_subscription_cancelled(db: Session, payload: dict, now: datetime) -> None:
    account = _find_account_by_subscription_id(db, payload)
    if account is None:
        return
    _record_history(
        db,
        account,
        "cancelled",
        account.subscription_tier,
        account.subscription_tier,
        account.razorpay_subscription_id,
        now,
    )
    logger.info(
        "Subscription cancelled for user %s — stays Pro until %s + grace",
        account.id,
        account.subscription_expires_at,
    )


def _handle_payment_failed(db: Session, payload: dict, now: datetime) -> None:
    account = _find_account_by_subscription_id(db, payload)
    if account is None:
        return
    _record_history(
        db,
        account,
        "payment_failed",
        account.subscription_tier,
        account.subscription_tier,
        account.razorpay_subscription_id,
        now,
    )
    logger.warning("Payment failed for user %s", account.id)
