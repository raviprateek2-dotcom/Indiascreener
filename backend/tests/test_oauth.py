"""
Social-login (Google + Apple) tests — the account find-or-create/link logic,
config gating, and route behavior when unconfigured. The full OAuth redirect
dance needs a real provider and can't run here; everything testable without
real credentials is covered.
"""

from __future__ import annotations

import datetime as dt

import pytest
from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.core.config import settings
from app.models.users import Account
from app.services.oauth import (
    OAuthError,
    authorize_url,
    find_or_create_oauth_user,
    is_configured,
)


def _mk_account(db: Session, email: str, **kw) -> Account:
    account = Account(email=email, created_at=dt.datetime.now(dt.UTC), **kw)
    db.add(account)
    db.flush()
    return account


# --- find_or_create / linking -------------------------------------------------
def test_creates_new_oauth_account(db: Session) -> None:
    acct, created = find_or_create_oauth_user(db, "google", "sub-new", "new@example.com", True)
    assert created is True
    assert acct.oauth_provider == "google"
    assert acct.oauth_subject == "sub-new"
    assert acct.email_verified is True
    assert acct.password_hash is None


def test_returns_existing_by_provider_identity(db: Session) -> None:
    a1, _ = find_or_create_oauth_user(db, "google", "sub-x", "x@example.com", True)
    a2, created = find_or_create_oauth_user(db, "google", "sub-x", "x@example.com", True)
    assert created is False
    assert a2.id == a1.id


def test_links_existing_account_on_verified_email(db: Session) -> None:
    existing = _mk_account(db, "link@example.com", password_hash="x", email_verified=False)
    acct, created = find_or_create_oauth_user(db, "google", "sub-link", "link@example.com", True)
    assert created is False
    assert acct.id == existing.id
    assert acct.oauth_provider == "google"
    assert acct.email_verified is True  # provider-verified -> now verified


def test_refuses_to_link_on_unverified_email(db: Session) -> None:
    # An existing account + an UNVERIFIED provider email is the takeover vector.
    _mk_account(db, "taken@example.com", password_hash="x")
    with pytest.raises(OAuthError):
        find_or_create_oauth_user(db, "google", "sub-bad", "taken@example.com", False)


def test_requires_an_email(db: Session) -> None:
    with pytest.raises(OAuthError):
        find_or_create_oauth_user(db, "google", "sub-noemail", None, True)


# --- config gating ------------------------------------------------------------
def test_is_configured_false_without_settings() -> None:
    assert is_configured("google") is False
    assert is_configured("apple") is False
    assert is_configured("nonexistent") is False


def test_authorize_url_has_expected_params(monkeypatch) -> None:
    monkeypatch.setattr(settings, "google_oauth_client_id", "cid-123")
    url = authorize_url("google", "the-state", "the-nonce")
    assert url.startswith("https://accounts.google.com/o/oauth2/v2/auth?")
    assert "client_id=cid-123" in url
    assert "state=the-state" in url
    assert "nonce=the-nonce" in url
    assert "response_type=code" in url


# --- routes -------------------------------------------------------------------
def test_providers_empty_when_unconfigured(client: TestClient) -> None:
    resp = client.get("/auth/oauth/providers")
    assert resp.status_code == 200
    assert resp.json()["providers"] == []


def test_start_404_when_provider_unconfigured(client: TestClient) -> None:
    resp = client.get("/auth/oauth/google/start", follow_redirects=False)
    assert resp.status_code == 404
