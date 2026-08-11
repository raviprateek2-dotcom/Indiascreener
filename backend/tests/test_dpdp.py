"""
DPDP data export and account deletion — confirmed against real data
across every table that references user_id, not just that the endpoint
returns 200. See app/services/export.py and app/services/deletion.py.
"""

from __future__ import annotations

import json
import uuid as uuid_module

from fastapi.testclient import TestClient
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.cookies import CSRF_COOKIE, CSRF_HEADER
from app.models.users import Account, Notification, PushSubscription, WatchlistItem
from app.services import notifications as notifications_service
from app.services import push as push_service

SIGNUP_BODY = {
    "email": "dpdp-user@example.com",
    "password": "correct-horse-battery-staple",
    "consent_given": True,
    "consent_version": "v1",
}


def _signup_with_watchlist_item(client: TestClient) -> str:
    signup_response = client.post("/auth/signup", json=SIGNUP_BODY)
    assert signup_response.status_code == 201
    user_id = signup_response.json()["id"]

    csrf = client.cookies.get(CSRF_COOKIE)
    add_response = client.post("/watchlist", json={"symbol": "TCS"}, headers={CSRF_HEADER: csrf})
    assert add_response.status_code == 201
    return user_id


def test_data_export_includes_watchlist_item(client: TestClient) -> None:
    _signup_with_watchlist_item(client)
    csrf = client.cookies.get(CSRF_COOKIE)

    response = client.post("/account/export", headers={CSRF_HEADER: csrf})
    assert response.status_code == 200

    export_data = json.loads(response.content)
    assert export_data["account"]["email"] == SIGNUP_BODY["email"]
    assert len(export_data["watchlist_items"]) == 1
    assert export_data["watchlist_items"][0]["symbol"] == "TCS"
    # The password hash must never appear in an export.
    assert "password_hash" not in export_data["account"]


def test_account_deletion_removes_watchlist_and_anonymizes_account(
    client: TestClient, db: Session
) -> None:
    user_id = _signup_with_watchlist_item(client)
    csrf = client.cookies.get(CSRF_COOKIE)

    response = client.post("/account/deletion", headers={CSRF_HEADER: csrf})
    assert response.status_code == 200

    remaining_items = (
        db.execute(select(WatchlistItem).where(WatchlistItem.user_id == user_id)).scalars().all()
    )
    assert remaining_items == []

    account = db.get(Account, user_id)
    assert account is not None  # anonymized, not hard-deleted — see deletion.py's docstring
    assert account.email != SIGNUP_BODY["email"]
    assert account.email.endswith("@deleted.indiscreener.invalid")
    assert account.is_active is False


def test_deleted_account_cannot_log_in(client: TestClient) -> None:
    _signup_with_watchlist_item(client)
    csrf = client.cookies.get(CSRF_COOKIE)
    client.post("/account/deletion", headers={CSRF_HEADER: csrf})

    client.cookies.clear()
    login_response = client.post(
        "/auth/login",
        json={"email": SIGNUP_BODY["email"], "password": SIGNUP_BODY["password"]},
    )
    assert login_response.status_code == 401


def _signup_with_notification_and_push_subscription(client: TestClient, db: Session) -> str:
    signup_response = client.post(
        "/auth/signup",
        json={**SIGNUP_BODY, "email": "dpdp-user-2@example.com"},
    )
    assert signup_response.status_code == 201
    user_id = uuid_module.UUID(signup_response.json()["id"])

    notifications_service.create_notification(
        db, user_id, title="Alert met", body="TCS crossed your threshold", kind="alert"
    )
    push_service.create_subscription(
        db,
        user_id,
        endpoint="https://push.example/dpdp-test",
        p256dh_key="test-p256dh",
        auth_key="test-auth",
        user_agent="pytest",
    )
    db.commit()
    return str(user_id)


def test_data_export_includes_notifications_and_push_subscriptions(
    client: TestClient, db: Session
) -> None:
    _signup_with_notification_and_push_subscription(client, db)
    csrf = client.cookies.get(CSRF_COOKIE)

    response = client.post("/account/export", headers={CSRF_HEADER: csrf})
    assert response.status_code == 200

    export_data = json.loads(response.content)
    assert len(export_data["notifications"]) == 1
    assert export_data["notifications"][0]["title"] == "Alert met"
    assert len(export_data["push_subscriptions"]) == 1
    assert export_data["push_subscriptions"][0]["endpoint"] == "https://push.example/dpdp-test"
    # The push encryption keys are never exported -- see export.py's own
    # comment on why (same rationale as password_hash's exclusion above).
    assert "p256dh_key" not in export_data["push_subscriptions"][0]
    assert "auth_key" not in export_data["push_subscriptions"][0]


def test_account_deletion_removes_notifications_and_push_subscriptions(
    client: TestClient, db: Session
) -> None:
    user_id = _signup_with_notification_and_push_subscription(client, db)
    csrf = client.cookies.get(CSRF_COOKIE)

    response = client.post("/account/deletion", headers={CSRF_HEADER: csrf})
    assert response.status_code == 200

    remaining_notifications = (
        db.execute(select(Notification).where(Notification.user_id == user_id)).scalars().all()
    )
    assert remaining_notifications == []

    remaining_subscriptions = (
        db.execute(select(PushSubscription).where(PushSubscription.user_id == user_id))
        .scalars()
        .all()
    )
    assert remaining_subscriptions == []
