"""
In-app notification centre -- BUILD_PLAN_V2 Prompt 20.

Rule 7 focus, same as test_alerts.py: Notification rows are read/marked
through user_id-scoped queries, and there are explicit cross-user tests
proving a real id from another account is unreachable, not just absent
from the UI.
"""

from __future__ import annotations

import datetime as dt
import uuid as uuid_module

from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.core.cookies import CSRF_COOKIE, CSRF_HEADER
from app.main import app
from app.models.users import Account
from app.services import notifications as notifications_service


def _account(db: Session, email: str) -> Account:
    account = Account(
        email=email,
        password_hash="x",
        email_verified=True,
        created_at=dt.datetime.now(dt.UTC),
    )
    db.add(account)
    db.commit()
    return account


def _signup(client: TestClient, email: str) -> None:
    resp = client.post(
        "/auth/signup",
        json={
            "email": email,
            "password": "correct-horse-battery-staple",
            "consent_given": True,
            "consent_version": "v1",
        },
    )
    assert resp.status_code == 201, resp.text


# --------------------------------------------------------------------------
# Service layer
# --------------------------------------------------------------------------


def test_notification_starts_unread(db: Session) -> None:
    account = _account(db, "zq-notif-unread@example.com")
    notifications_service.create_notification(db, account.id, title="t", body="b", kind="alert")
    db.commit()

    rows = notifications_service.list_notifications(db, account.id)
    assert len(rows) == 1
    assert rows[0]["read_at"] is None
    assert notifications_service.unread_count(db, account.id) == 1


def test_mark_read_is_idempotent(db: Session) -> None:
    account = _account(db, "zq-notif-idempotent@example.com")
    n = notifications_service.create_notification(db, account.id, title="t", body="b", kind="alert")
    db.commit()

    assert notifications_service.mark_read(db, account.id, n.id) is True
    first_read_at = notifications_service.list_notifications(db, account.id)[0]["read_at"]
    assert first_read_at is not None

    # Marking again does not move the read_at timestamp forward.
    assert notifications_service.mark_read(db, account.id, n.id) is True
    assert notifications_service.list_notifications(db, account.id)[0]["read_at"] == first_read_at
    assert notifications_service.unread_count(db, account.id) == 0


def test_mark_read_is_scoped_to_the_owner(db: Session) -> None:
    alice = _account(db, "zq-notif-alice@example.com")
    bob = _account(db, "zq-notif-bob@example.com")
    n = notifications_service.create_notification(db, alice.id, title="t", body="b", kind="alert")
    db.commit()

    # Bob holds a genuine notification id and still can't touch it -- and
    # the same answer as a made-up id, so this can't probe what exists.
    assert notifications_service.mark_read(db, bob.id, n.id) is False
    assert notifications_service.mark_read(db, bob.id, uuid_module.uuid4()) is False
    assert notifications_service.unread_count(db, alice.id) == 1


def test_list_notifications_is_scoped_to_the_owner(db: Session) -> None:
    alice = _account(db, "zq-notif-list-alice@example.com")
    bob = _account(db, "zq-notif-list-bob@example.com")
    notifications_service.create_notification(db, alice.id, title="t", body="b", kind="alert")
    db.commit()

    assert len(notifications_service.list_notifications(db, alice.id)) == 1
    assert notifications_service.list_notifications(db, bob.id) == []


def test_unread_only_filter(db: Session) -> None:
    account = _account(db, "zq-notif-filter@example.com")
    read_one = notifications_service.create_notification(
        db, account.id, title="read", body="b", kind="alert"
    )
    notifications_service.create_notification(
        db, account.id, title="unread", body="b", kind="alert"
    )
    db.commit()
    notifications_service.mark_read(db, account.id, read_one.id)

    unread = notifications_service.list_notifications(db, account.id, unread_only=True)
    assert [n["title"] for n in unread] == ["unread"]


def test_mark_all_read_returns_the_count_actually_changed(db: Session) -> None:
    account = _account(db, "zq-notif-markall@example.com")
    first = notifications_service.create_notification(
        db, account.id, title="a", body="b", kind="alert"
    )
    notifications_service.create_notification(db, account.id, title="c", body="d", kind="alert")
    db.commit()
    notifications_service.mark_read(db, account.id, first.id)

    # Only the one still-unread row should count.
    assert notifications_service.mark_all_read(db, account.id) == 1
    assert notifications_service.unread_count(db, account.id) == 0
    # Idempotent: nothing left to change.
    assert notifications_service.mark_all_read(db, account.id) == 0


# --------------------------------------------------------------------------
# HTTP surface
# --------------------------------------------------------------------------


def test_notifications_require_authentication(client: TestClient) -> None:
    anon = TestClient(app)
    assert anon.get("/notifications").status_code == 401


def test_notifications_endpoint_carries_the_disclaimer_and_unread_count(
    client: TestClient, db: Session
) -> None:
    owner = TestClient(app)
    _signup(owner, "zq-notif-http@example.com")
    account = db.query(Account).filter(Account.email == "zq-notif-http@example.com").one()
    notifications_service.create_notification(db, account.id, title="t", body="b", kind="alert")
    db.commit()

    resp = owner.get("/notifications")
    assert resp.status_code == 200
    body = resp.json()
    assert body["disclaimer"]  # CLAUDE.md rule 4
    assert body["unread_count"] == 1
    assert len(body["notifications"]) == 1


def test_mark_read_over_http_requires_csrf(client: TestClient, db: Session) -> None:
    owner = TestClient(app)
    _signup(owner, "zq-notif-csrf@example.com")
    account = db.query(Account).filter(Account.email == "zq-notif-csrf@example.com").one()
    n = notifications_service.create_notification(db, account.id, title="t", body="b", kind="alert")
    db.commit()

    resp = owner.post(f"/notifications/{n.id}/read")
    assert resp.status_code == 403


def test_cross_user_mark_read_over_http_is_404_not_a_leak(client: TestClient, db: Session) -> None:
    alice = TestClient(app)
    bob = TestClient(app)
    _signup(alice, "zq-notif-http-alice@example.com")
    _signup(bob, "zq-notif-http-bob@example.com")
    alice_account = (
        db.query(Account).filter(Account.email == "zq-notif-http-alice@example.com").one()
    )
    n = notifications_service.create_notification(
        db, alice_account.id, title="t", body="b", kind="alert"
    )
    db.commit()

    csrf_b = bob.cookies.get(CSRF_COOKIE)
    resp = bob.post(f"/notifications/{n.id}/read", headers={CSRF_HEADER: csrf_b})
    assert resp.status_code == 404

    # Genuinely unread from Alice's side still.
    assert alice.get("/notifications").json()["unread_count"] == 1


def test_read_all_over_http(client: TestClient, db: Session) -> None:
    owner = TestClient(app)
    _signup(owner, "zq-notif-readall@example.com")
    account = db.query(Account).filter(Account.email == "zq-notif-readall@example.com").one()
    notifications_service.create_notification(db, account.id, title="a", body="b", kind="alert")
    notifications_service.create_notification(db, account.id, title="c", body="d", kind="alert")
    db.commit()

    csrf = owner.cookies.get(CSRF_COOKIE)
    resp = owner.post("/notifications/read-all", headers={CSRF_HEADER: csrf})
    assert resp.status_code == 200
    assert resp.json()["marked_read"] == 2
    assert owner.get("/notifications").json()["unread_count"] == 0
