"""
Prompt 18c -- editable key-metrics header. Service-layer tests for
app/services/key_metrics.py plus endpoint tests for GET/PUT/DELETE
/account/key-metrics.

Authenticated requests are built directly (real Account row + real
access_token cookie via create_access_token), not through
POST /auth/signup -- same reasoning as test_screener_community.py's
module docstring (signup needs a real RESEND_API_KEY unavailable here).
"""

from __future__ import annotations

import datetime as dt
import uuid as uuid_module

import pytest
from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.core.security import create_access_token, hash_password
from app.models.users import Account
from app.services import key_metrics
from app.services.company_detail import DEFAULT_KEY_METRICS
from app.services.key_metrics import InvalidKeyMetricsError

CSRF_VALUE = "test-csrf-token"


def _create_user(db: Session, email: str, *, tier: str = "free") -> Account:
    account = Account(
        id=uuid_module.uuid4(),
        email=email,
        password_hash=hash_password("irrelevant-not-used-by-these-tests"),
        created_at=dt.datetime.now(dt.UTC),
        is_active=True,
        email_verified=True,
        is_admin=False,
        subscription_tier=tier,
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


def test_resolve_key_metrics_returns_default_for_anonymous_user() -> None:
    assert key_metrics.resolve_key_metrics(None, DEFAULT_KEY_METRICS) == DEFAULT_KEY_METRICS


def test_resolve_key_metrics_returns_default_when_user_has_no_preference(db: Session) -> None:
    user = _create_user(db, "resolve-none@example.com")
    assert key_metrics.resolve_key_metrics(user, DEFAULT_KEY_METRICS) == DEFAULT_KEY_METRICS


def test_resolve_key_metrics_returns_stored_selection(db: Session) -> None:
    user = _create_user(db, "resolve-custom@example.com")
    user.key_metrics = ["pe", "roe"]
    db.commit()
    assert key_metrics.resolve_key_metrics(user, DEFAULT_KEY_METRICS) == ["pe", "roe"]


def test_resolve_key_metrics_drops_a_retired_metric_but_keeps_valid_ones(db: Session) -> None:
    user = _create_user(db, "resolve-retired@example.com")
    user.key_metrics = ["pe", "not_a_real_metric", "roe"]
    db.commit()
    assert key_metrics.resolve_key_metrics(user, DEFAULT_KEY_METRICS) == ["pe", "roe"]


def test_resolve_key_metrics_falls_back_to_default_when_nothing_survives(db: Session) -> None:
    user = _create_user(db, "resolve-all-retired@example.com")
    user.key_metrics = ["not_real_1", "not_real_2"]
    db.commit()
    assert key_metrics.resolve_key_metrics(user, DEFAULT_KEY_METRICS) == DEFAULT_KEY_METRICS


def test_set_key_metrics_persists_a_valid_selection(db: Session) -> None:
    user = _create_user(db, "set-valid@example.com")
    result = key_metrics.set_key_metrics(user, ["pe", "roe", "roce"])
    assert result == ["pe", "roe", "roce"]
    assert user.key_metrics == ["pe", "roe", "roce"]


def test_set_key_metrics_rejects_unknown_metric(db: Session) -> None:
    user = _create_user(db, "set-unknown@example.com")
    with pytest.raises(InvalidKeyMetricsError, match="Unknown metric"):
        key_metrics.set_key_metrics(user, ["pe", "not_a_real_metric"])


def test_set_key_metrics_rejects_empty_selection(db: Session) -> None:
    user = _create_user(db, "set-empty@example.com")
    with pytest.raises(InvalidKeyMetricsError):
        key_metrics.set_key_metrics(user, [])


def test_set_key_metrics_rejects_too_many_metrics(db: Session) -> None:
    user = _create_user(db, "set-too-many@example.com")
    with pytest.raises(InvalidKeyMetricsError):
        key_metrics.set_key_metrics(user, ["pe"] * 13)


def test_set_key_metrics_rejects_duplicates(db: Session) -> None:
    user = _create_user(db, "set-dupes@example.com")
    with pytest.raises(InvalidKeyMetricsError, match="Duplicate"):
        key_metrics.set_key_metrics(user, ["pe", "pe"])


# --- endpoints ---------------------------------------------------------


def test_get_key_metrics_requires_login(client: TestClient) -> None:
    response = client.get("/account/key-metrics")
    assert response.status_code == 401


def test_get_key_metrics_returns_default_and_full_registry(client: TestClient, db: Session) -> None:
    user = _create_user(db, "get-default@example.com")
    _authed_client(client, user)
    response = client.get("/account/key-metrics")
    assert response.status_code == 200
    body = response.json()
    assert body["selected"] == DEFAULT_KEY_METRICS
    assert body["is_default"] is True
    assert any(m["metric"] == "roce" for m in body["available"])


def test_put_key_metrics_persists_and_get_reflects_it(client: TestClient, db: Session) -> None:
    user = _create_user(db, "put-persist@example.com", tier="pro")
    _authed_client(client, user)
    put_response = client.put("/account/key-metrics", json={"metrics": ["pe", "roe"]})
    assert put_response.status_code == 200
    assert put_response.json() == {"selected": ["pe", "roe"], "is_default": False}

    get_response = client.get("/account/key-metrics")
    assert get_response.json()["selected"] == ["pe", "roe"]
    assert get_response.json()["is_default"] is False


def test_put_key_metrics_rejects_unknown_metric_with_400(client: TestClient, db: Session) -> None:
    user = _create_user(db, "put-unknown@example.com", tier="pro")
    _authed_client(client, user)
    response = client.put("/account/key-metrics", json={"metrics": ["not_a_real_metric"]})
    assert response.status_code == 400


def test_put_key_metrics_requires_csrf_header(client: TestClient, db: Session) -> None:
    user = _create_user(db, "put-no-csrf@example.com", tier="pro")
    token = create_access_token(user_id=user.id, is_admin=False)
    client.cookies.set("access_token", token)
    client.cookies.set("csrf_token", CSRF_VALUE)
    # Deliberately no X-CSRF-Token header this time.
    response = client.put("/account/key-metrics", json={"metrics": ["pe"]})
    assert response.status_code == 403


def test_delete_key_metrics_resets_to_default(client: TestClient, db: Session) -> None:
    user = _create_user(db, "delete-reset@example.com", tier="pro")
    _authed_client(client, user)
    client.put("/account/key-metrics", json={"metrics": ["pe"]})

    delete_response = client.delete("/account/key-metrics")
    assert delete_response.status_code == 200
    assert delete_response.json() == {"selected": DEFAULT_KEY_METRICS, "is_default": True}

    get_response = client.get("/account/key-metrics")
    assert get_response.json()["is_default"] is True


def test_key_metrics_preference_does_not_leak_between_users(
    client: TestClient, db: Session
) -> None:
    user_a = _create_user(db, "leak-a@example.com", tier="pro")
    user_b = _create_user(db, "leak-b@example.com")

    _authed_client(client, user_a)
    client.put("/account/key-metrics", json={"metrics": ["pe", "roe"]})

    _authed_client(client, user_b)
    response = client.get("/account/key-metrics")
    assert response.json()["selected"] == DEFAULT_KEY_METRICS
    assert response.json()["is_default"] is True
