"""
Web push -- BUILD_PLAN_V2 Prompt 20.

Service-level tests for subscribe/unsubscribe/send. `send_push` itself
is tested against a monkeypatched `pywebpush.webpush` -- a real send
would require a real browser-issued subscription and a real push
service round trip, which is exactly the kind of "real network call"
CLAUDE.md rule 5 keeps out of a live request path and out of a unit
test. The 404/410-deletes-the-row behaviour is the one real business
logic worth pinning here; the HTTP call itself is pywebpush's problem,
not ours.
"""

from __future__ import annotations

import datetime as dt
import json
import uuid as uuid_module

import pytest
from fastapi.testclient import TestClient
from pywebpush import WebPushException
from sqlalchemy.orm import Session

from app.core.cookies import CSRF_COOKIE, CSRF_HEADER
from app.main import app
from app.models.users import Account, PushSubscription
from app.services import push as push_service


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


def _subscription(
    db: Session, account: Account, endpoint: str = "https://push.example/x"
) -> PushSubscription:
    sub = push_service.create_subscription(
        db,
        account.id,
        endpoint=endpoint,
        p256dh_key="p256dh",
        auth_key="auth",
        user_agent="pytest",
    )
    db.commit()
    db.refresh(sub)  # force-load attributes now, while still attached
    # Expunged immediately: these tests only ever need the id/endpoint
    # values (captured by the caller right after this returns), never
    # the live object. Left attached, a later query for the same PK
    # would hit SQLAlchemy's identity-map "refresh this known instance"
    # path -- the same one Session.get uses -- and raise
    # ObjectDeletedError instead of returning None once a test deletes
    # the row, rather than doing a plain fresh SELECT. The refresh
    # above means the already-detached instance's attributes are still
    # readable afterward (no further DB access needed for them).
    db.expunge(sub)
    return sub


def _find(db: Session, subscription_id: uuid_module.UUID) -> PushSubscription | None:
    return db.query(PushSubscription).filter(PushSubscription.id == subscription_id).first()


# --------------------------------------------------------------------------
# Subscribe / unsubscribe
# --------------------------------------------------------------------------


def test_create_subscription_upserts_by_endpoint(db: Session) -> None:
    account = _account(db, "zq-push-upsert@example.com")
    first = _subscription(db, account, endpoint="https://push.example/same")

    # Re-subscribing with the same endpoint but different keys updates
    # the existing row rather than violating the unique constraint.
    updated = push_service.create_subscription(
        db,
        account.id,
        endpoint="https://push.example/same",
        p256dh_key="new-p256dh",
        auth_key="new-auth",
        user_agent="pytest-2",
    )
    db.commit()

    assert updated.id == first.id
    same_endpoint_count = (
        db.query(PushSubscription)
        .filter(PushSubscription.endpoint == "https://push.example/same")
        .count()
    )
    assert same_endpoint_count == 1
    refreshed = _find(db, first.id)
    assert refreshed is not None
    assert refreshed.p256dh_key == "new-p256dh"


def test_delete_subscription_is_scoped_to_the_owner(db: Session) -> None:
    alice = _account(db, "zq-push-alice@example.com")
    bob = _account(db, "zq-push-bob@example.com")
    sub = _subscription(db, alice, endpoint="https://push.example/alice")
    # Captured up front: delete_subscription always commits (even a
    # no-op delete), which expires `sub`, and accessing its attributes
    # afterward would force a refresh against a row that may by then be
    # genuinely gone -- see _find's own docstring for the exact failure.
    sub_id, sub_endpoint = sub.id, sub.endpoint

    # Bob cannot delete Alice's subscription by guessing her endpoint.
    assert push_service.delete_subscription(db, bob.id, sub_endpoint) is False
    assert _find(db, sub_id) is not None

    assert push_service.delete_subscription(db, alice.id, sub_endpoint) is True
    assert _find(db, sub_id) is None


def test_delete_subscription_is_idempotent_for_a_nonexistent_endpoint(db: Session) -> None:
    account = _account(db, "zq-push-nosuch@example.com")
    assert push_service.delete_subscription(db, account.id, "https://push.example/nope") is False


# --------------------------------------------------------------------------
# Sending
# --------------------------------------------------------------------------


def test_send_push_no_ops_when_not_configured(db: Session, monkeypatch: pytest.MonkeyPatch) -> None:
    from app.core.config import settings

    monkeypatch.setattr(settings, "vapid_public_key", None)
    monkeypatch.setattr(settings, "vapid_private_key", None)
    account = _account(db, "zq-push-unconfigured@example.com")
    sub = _subscription(db, account)

    sent = push_service.send_push(db, sub, title="t", body="b", link="/alerts")
    assert sent is False
    # No attempt to call the push service at all -- the row survives.
    assert _find(db, sub.id) is not None


def test_send_push_deletes_the_subscription_on_410_gone(
    db: Session, monkeypatch: pytest.MonkeyPatch
) -> None:
    from app.core.config import settings

    monkeypatch.setattr(settings, "vapid_public_key", "pub")
    monkeypatch.setattr(settings, "vapid_private_key", "priv")
    account = _account(db, "zq-push-410@example.com")
    sub = _subscription(db, account)

    class _Resp:
        status_code = 410

    def _raise(*args: object, **kwargs: object) -> None:
        raise WebPushException("gone", response=_Resp())

    monkeypatch.setattr(push_service, "webpush", _raise)

    sub_id = sub.id
    sent = push_service.send_push(db, sub, title="t", body="b", link="/alerts")
    assert sent is False
    assert _find(db, sub_id) is None


def test_send_push_deletes_the_subscription_on_404_too(
    db: Session, monkeypatch: pytest.MonkeyPatch
) -> None:
    """Some push services 404 a dead endpoint instead of the spec's 410."""
    from app.core.config import settings

    monkeypatch.setattr(settings, "vapid_public_key", "pub")
    monkeypatch.setattr(settings, "vapid_private_key", "priv")
    account = _account(db, "zq-push-404@example.com")
    sub = _subscription(db, account)

    class _Resp:
        status_code = 404

    def _raise(*args: object, **kwargs: object) -> None:
        raise WebPushException("not found", response=_Resp())

    monkeypatch.setattr(push_service, "webpush", _raise)

    sub_id = sub.id
    push_service.send_push(db, sub, title="t", body="b", link="/alerts")
    assert _find(db, sub_id) is None


def test_send_push_keeps_the_subscription_on_a_transient_error(
    db: Session, monkeypatch: pytest.MonkeyPatch
) -> None:
    """A 5xx or network blip must not delete a live subscription --
    only a definitive 404/410 means the endpoint is really gone."""
    from app.core.config import settings

    monkeypatch.setattr(settings, "vapid_public_key", "pub")
    monkeypatch.setattr(settings, "vapid_private_key", "priv")
    account = _account(db, "zq-push-transient@example.com")
    sub = _subscription(db, account)

    class _Resp:
        status_code = 503

    def _raise(*args: object, **kwargs: object) -> None:
        raise WebPushException("server error", response=_Resp())

    monkeypatch.setattr(push_service, "webpush", _raise)

    sent = push_service.send_push(db, sub, title="t", body="b", link="/alerts")
    assert sent is False
    assert _find(db, sub.id) is not None


def test_send_push_succeeds(db: Session, monkeypatch: pytest.MonkeyPatch) -> None:
    from app.core.config import settings

    monkeypatch.setattr(settings, "vapid_public_key", "pub")
    monkeypatch.setattr(settings, "vapid_private_key", "priv")
    account = _account(db, "zq-push-success@example.com")
    sub = _subscription(db, account)

    calls: list[dict] = []
    monkeypatch.setattr(push_service, "webpush", lambda **kwargs: calls.append(kwargs) or "sent")

    sent = push_service.send_push(db, sub, title="t", body="b", link="/alerts")
    assert sent is True
    assert len(calls) == 1
    assert calls[0]["subscription_info"]["endpoint"] == sub.endpoint
    # "url", not "link" -- matches sw.js's push listener, which reads
    # payload.url for the notificationclick target (Prompt 12).
    payload = json.loads(calls[0]["data"])
    assert payload["url"] == "/alerts"
    assert "link" not in payload
    assert _find(db, sub.id) is not None


# --------------------------------------------------------------------------
# HTTP surface
# --------------------------------------------------------------------------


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


def test_vapid_public_key_is_public_and_reflects_configuration(
    client: TestClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    from app.core.config import settings

    monkeypatch.setattr(settings, "vapid_public_key", None)
    anon = TestClient(app)
    resp = anon.get("/push/vapid-public-key")
    assert resp.status_code == 200
    assert resp.json()["vapid_public_key"] is None

    monkeypatch.setattr(settings, "vapid_public_key", "a-real-key")
    resp = anon.get("/push/vapid-public-key")
    assert resp.json()["vapid_public_key"] == "a-real-key"


def test_subscribe_requires_authentication(client: TestClient) -> None:
    # 401 or 403 depending on which dependency FastAPI evaluates first
    # (auth vs. the route-level CSRF check) -- same defensive pattern as
    # test_alerts_require_authentication's POST assertion in
    # test_alerts.py, for the same reason.
    anon = TestClient(app)
    resp = anon.post(
        "/push/subscribe",
        json={"endpoint": "https://push.example/anon", "keys": {"p256dh": "a", "auth": "b"}},
    )
    assert resp.status_code in (401, 403)


def test_subscribe_requires_csrf(client: TestClient, db: Session) -> None:
    owner = TestClient(app)
    _signup(owner, "zq-push-http-csrf@example.com")
    resp = owner.post(
        "/push/subscribe",
        json={"endpoint": "https://push.example/csrf", "keys": {"p256dh": "a", "auth": "b"}},
    )
    assert resp.status_code == 403


def test_subscribe_and_unsubscribe_over_http(client: TestClient, db: Session) -> None:
    owner = TestClient(app)
    _signup(owner, "zq-push-http@example.com")
    csrf = owner.cookies.get(CSRF_COOKIE)
    account = db.query(Account).filter(Account.email == "zq-push-http@example.com").one()

    resp = owner.post(
        "/push/subscribe",
        json={
            "endpoint": "https://push.example/http",
            "keys": {"p256dh": "a", "auth": "b"},
        },
        headers={CSRF_HEADER: csrf},
    )
    assert resp.status_code == 201, resp.text
    stored = (
        db.query(PushSubscription)
        .filter(
            PushSubscription.user_id == account.id,
            PushSubscription.endpoint == "https://push.example/http",
        )
        .first()
    )
    assert stored is not None
    assert stored.p256dh_key == "a"

    resp = owner.post(
        "/push/unsubscribe",
        json={"endpoint": "https://push.example/http"},
        headers={CSRF_HEADER: csrf},
    )
    assert resp.status_code == 200
    assert (
        db.query(PushSubscription)
        .filter(
            PushSubscription.user_id == account.id,
            PushSubscription.endpoint == "https://push.example/http",
        )
        .first()
        is None
    )
