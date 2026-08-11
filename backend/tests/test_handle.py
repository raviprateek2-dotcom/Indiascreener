"""
Community-screen public handle (Prompt 17 Slice C's deferred piece --
see app/services/handle.py). Service-layer tests plus endpoint tests
for PUT /account/handle, mirroring test_key_metrics.py's structure.
"""

from __future__ import annotations

import datetime as dt
import uuid as uuid_module

import pytest
from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.core.security import create_access_token, hash_password
from app.models.users import Account
from app.services import handle as handle_service
from app.services.handle import HandleTakenError, InvalidHandleError

CSRF_VALUE = "test-csrf-token"


def _create_user(db: Session, email: str) -> Account:
    account = Account(
        id=uuid_module.uuid4(),
        email=email,
        password_hash=hash_password("irrelevant-not-used-by-these-tests"),
        created_at=dt.datetime.now(dt.UTC),
        is_active=True,
        email_verified=True,
        is_admin=False,
    )
    db.add(account)
    db.commit()
    db.refresh(account)
    return account


def _authed_client(client: TestClient, account: Account) -> TestClient:
    token = create_access_token(user_id=account.id, is_admin=account.is_admin)
    client.cookies.set("access_token", token)
    client.cookies.set("csrf_token", CSRF_VALUE)
    client.headers.update({"X-CSRF-Token": CSRF_VALUE})
    return client


# --- service layer ---------------------------------------------------------


def test_set_handle_persists_a_valid_handle(db: Session) -> None:
    user = _create_user(db, "set-valid@example.com")
    result = handle_service.set_handle(db, user, "quant_trader_42")
    assert result == "quant_trader_42"
    assert user.handle == "quant_trader_42"


def test_set_handle_strips_surrounding_whitespace(db: Session) -> None:
    user = _create_user(db, "set-whitespace@example.com")
    result = handle_service.set_handle(db, user, "  spaced_out  ")
    assert result == "spaced_out"


def test_set_handle_rejects_too_short(db: Session) -> None:
    user = _create_user(db, "set-short@example.com")
    with pytest.raises(InvalidHandleError):
        handle_service.set_handle(db, user, "ab")


def test_set_handle_rejects_too_long(db: Session) -> None:
    user = _create_user(db, "set-long@example.com")
    with pytest.raises(InvalidHandleError):
        handle_service.set_handle(db, user, "a" * 31)


def test_set_handle_rejects_disallowed_characters(db: Session) -> None:
    user = _create_user(db, "set-badchars@example.com")
    for bad in ("has space", "has-hyphen", "has.dot", "emoji😀ok"):
        with pytest.raises(InvalidHandleError):
            handle_service.set_handle(db, user, bad)


def test_set_handle_none_or_empty_clears_it(db: Session) -> None:
    user = _create_user(db, "set-clear@example.com")
    handle_service.set_handle(db, user, "temporary")
    assert user.handle == "temporary"

    assert handle_service.set_handle(db, user, None) is None
    assert user.handle is None

    handle_service.set_handle(db, user, "temporary_again")
    assert handle_service.set_handle(db, user, "   ") is None
    assert user.handle is None


def test_set_handle_allows_resubmitting_your_own_current_handle(db: Session) -> None:
    user = _create_user(db, "set-self@example.com")
    handle_service.set_handle(db, user, "same_handle")
    db.commit()
    # Must not self-conflict.
    result = handle_service.set_handle(db, user, "same_handle")
    assert result == "same_handle"


def test_set_handle_rejects_a_collision_with_another_account(db: Session) -> None:
    alice = _create_user(db, "collide-alice@example.com")
    bob = _create_user(db, "collide-bob@example.com")
    handle_service.set_handle(db, alice, "taken_handle")
    db.commit()

    with pytest.raises(HandleTakenError):
        handle_service.set_handle(db, bob, "taken_handle")


# --- endpoints ---------------------------------------------------------


def test_put_handle_requires_login(client: TestClient) -> None:
    # No cookies at all -- verify_csrf (a router-level dependency) fires
    # before get_current_user ever runs, so this is 403 (CSRF), not 401
    # (auth). Matches this endpoint's real dependency order, not a
    # separate "unauthenticated" path to special-case.
    response = client.put("/account/handle", json={"handle": "nope"})
    assert response.status_code == 403


def test_put_handle_persists_and_auth_me_reflects_it(client: TestClient, db: Session) -> None:
    user = _create_user(db, "put-persist@example.com")
    _authed_client(client, user)

    put_response = client.put("/account/handle", json={"handle": "real_trader"})
    assert put_response.status_code == 200
    assert put_response.json() == {"handle": "real_trader"}

    me_response = client.get("/auth/me")
    assert me_response.json()["handle"] == "real_trader"


def test_put_handle_rejects_bad_format_with_400(client: TestClient, db: Session) -> None:
    user = _create_user(db, "put-badformat@example.com")
    _authed_client(client, user)
    response = client.put("/account/handle", json={"handle": "no spaces allowed"})
    assert response.status_code == 400


def test_put_handle_rejects_collision_with_409(client: TestClient, db: Session) -> None:
    alice = _create_user(db, "put-collide-alice@example.com")
    bob = _create_user(db, "put-collide-bob@example.com")
    handle_service.set_handle(db, alice, "already_taken")
    db.commit()

    _authed_client(client, bob)
    response = client.put("/account/handle", json={"handle": "already_taken"})
    assert response.status_code == 409


def test_put_handle_clears_with_null(client: TestClient, db: Session) -> None:
    user = _create_user(db, "put-clear@example.com")
    _authed_client(client, user)
    client.put("/account/handle", json={"handle": "will_clear"})

    response = client.put("/account/handle", json={"handle": None})
    assert response.status_code == 200
    assert response.json() == {"handle": None}


def test_put_handle_requires_csrf_header(client: TestClient, db: Session) -> None:
    user = _create_user(db, "put-no-csrf@example.com")
    token = create_access_token(user_id=user.id, is_admin=False)
    client.cookies.set("access_token", token)
    client.cookies.set("csrf_token", CSRF_VALUE)
    # Deliberately no X-CSRF-Token header this time.
    response = client.put("/account/handle", json={"handle": "nope"})
    assert response.status_code == 403
