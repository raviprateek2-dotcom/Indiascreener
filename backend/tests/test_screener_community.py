"""
Community screens -- Prompt 17 Slice C. Endpoint-level tests against
the real Postgres/Redis test fixture, same convention as
test_screener_snapshot.py/test_screener_dsl_api.py.

Authenticated requests here are built directly (a real Account row +
a real access_token cookie via create_access_token), not through
POST /auth/signup -- signup sends a real verification email under
ENVIRONMENT=production, which requires a real RESEND_API_KEY this test
environment doesn't have (the same pre-existing, unrelated gap that
blocks test_admin.py/test_auth.py/etc. in this environment -- see
PROJECT_STATUS.md's Prompt 17 session). Building the session directly
tests exactly the same code path get_current_user/verify_csrf actually
run, without depending on email delivery to set up a test.
"""

from __future__ import annotations

import datetime as dt
import uuid as uuid_module

from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.core.security import create_access_token, hash_password
from app.models.users import Account, Screen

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
    # The cookie alone isn't enough -- verify_csrf's double-submit check
    # also requires the matching X-CSRF-Token header on every
    # state-changing request (real bug in an earlier version of this
    # helper: cookie set but header forgotten, which made every
    # mutating call in these tests 403 rather than exercising the real
    # behavior being tested).
    client.headers.update({"X-CSRF-Token": CSRF_VALUE})
    return client


_QUERY = {
    "type": "group",
    "logic": "AND",
    "conditions": [{"type": "condition", "metric": "roe", "operator": "gt", "value": 15}],
}


def test_create_share_sanitizes_a_script_tag_name_to_inert_text(client: TestClient) -> None:
    resp = client.post(
        "/screener/share",
        json={
            "name": "<script>alert(1)</script>My Screen",
            "type": "fundamental",
            "query": _QUERY,
        },
    )
    assert resp.status_code == 201
    # Tags stripped, text content kept -- inert, not executable, not
    # silently dropped either.
    assert "<script>" not in resp.json()["name"]
    assert "alert(1)" in resp.json()["name"]


def test_logged_out_share_can_never_be_public(client: TestClient) -> None:
    resp = client.post(
        "/screener/share",
        json={"name": "Anon Screen", "type": "fundamental", "query": _QUERY, "is_public": True},
    )
    assert resp.status_code == 201
    slug = resp.json()["share_slug"]
    feed = client.get("/screener/discover").json()
    assert not any(item["share_slug"] == slug for item in feed)


def test_publish_discover_clone_edit_original_stays_byte_identical(
    client: TestClient, db: Session
) -> None:
    user_a = _create_user(db, "zqcommunity_a@example.com")
    user_b = _create_user(db, "zqcommunity_b@example.com")

    _authed_client(client, user_a)
    created = client.post(
        "/screener/share",
        json={
            "name": "A's Quality Screen",
            "type": "fundamental",
            "query": _QUERY,
            "is_public": True,
            "description": "ROE above 15%",
        },
    )
    assert created.status_code == 201
    slug = created.json()["share_slug"]

    feed = client.get("/screener/discover").json()
    entry = next(item for item in feed if item["share_slug"] == slug)
    assert entry["creator_handle"] == "Anonymous"  # no handle set -- never the email
    assert entry["match_count"] is not None  # a real, freshly computed count

    # Snapshot A's screen exactly as stored, before B touches anything.
    original_row = db.query(Screen).filter(Screen.share_slug == slug).one()
    original_snapshot = {
        "name": original_row.name,
        "description": original_row.description,
        "query_json": original_row.query_json,
        "is_public": original_row.is_public,
    }

    _authed_client(client, user_b)
    cloned = client.post(f"/screener/screens/{slug}/clone")
    assert cloned.status_code == 201
    clone_slug = cloned.json()["share_slug"]
    assert clone_slug != slug

    edited = client.patch(
        f"/screener/screens/{clone_slug}",
        json={"is_public": True, "name": "B's Edited Version", "description": "Edited by B"},
    )
    assert edited.status_code == 200
    assert edited.json()["name"] == "B's Edited Version"

    # A's original: byte-identical, per this slice's own verify bar.
    db.expire_all()
    reloaded = db.query(Screen).filter(Screen.share_slug == slug).one()
    assert reloaded.name == original_snapshot["name"]
    assert reloaded.description == original_snapshot["description"]
    assert reloaded.query_json == original_snapshot["query_json"]
    assert reloaded.is_public == original_snapshot["is_public"]

    clone_row = db.query(Screen).filter(Screen.share_slug == clone_slug).one()
    assert clone_row.cloned_from_id == original_row.id
    assert clone_row.user_id == user_b.id


def test_clone_of_a_private_screen_404s(client: TestClient, db: Session) -> None:
    user_a = _create_user(db, "zqcommunity_priv_a@example.com")
    user_b = _create_user(db, "zqcommunity_priv_b@example.com")

    _authed_client(client, user_a)
    created = client.post(
        "/screener/share",
        json={"name": "Private Screen", "type": "fundamental", "query": _QUERY, "is_public": False},
    )
    slug = created.json()["share_slug"]

    _authed_client(client, user_b)
    resp = client.post(f"/screener/screens/{slug}/clone")
    assert resp.status_code == 404


def test_only_the_owner_can_publish_or_edit_a_screen(client: TestClient, db: Session) -> None:
    user_a = _create_user(db, "zqcommunity_owner_a@example.com")
    user_b = _create_user(db, "zqcommunity_owner_b@example.com")

    _authed_client(client, user_a)
    created = client.post(
        "/screener/share",
        json={"name": "A's Screen", "type": "fundamental", "query": _QUERY},
    )
    slug = created.json()["share_slug"]

    _authed_client(client, user_b)
    resp = client.patch(f"/screener/screens/{slug}", json={"is_public": True})
    assert resp.status_code == 403


def test_publish_requires_login(client: TestClient) -> None:
    # A fully cookie-less request fails CSRF verification before
    # get_current_user ever runs (verify_csrf is a route-level
    # dependency checked first) -- 403, not 401. Same behavior every
    # other CSRF-protected mutating route in this codebase already has
    # for a logged-out request with no cookies at all; not something
    # Slice C changes.
    resp = client.patch("/screener/screens/whatever-slug", json={"is_public": True})
    assert resp.status_code == 403


def test_clone_requires_login(client: TestClient) -> None:
    resp = client.post("/screener/screens/whatever-slug/clone")
    assert resp.status_code == 403


def test_report_does_not_require_login(client: TestClient, db: Session) -> None:
    user_a = _create_user(db, "zqcommunity_report_a@example.com")
    _authed_client(client, user_a)
    created = client.post(
        "/screener/share",
        json={
            "name": "Reportable Screen",
            "type": "fundamental",
            "query": _QUERY,
            "is_public": True,
        },
    )
    slug = created.json()["share_slug"]

    client.cookies.clear()  # logged-out from here on
    resp = client.post(f"/screener/screens/{slug}/report", json={"reason": "spam"})
    assert resp.status_code == 201


def test_discover_feed_sort_by_recency(client: TestClient, db: Session) -> None:
    user_a = _create_user(db, "zqcommunity_sort_a@example.com")
    _authed_client(client, user_a)
    client.post(
        "/screener/share",
        json={
            "name": "Recency Test Screen",
            "type": "fundamental",
            "query": _QUERY,
            "is_public": True,
        },
    )
    resp = client.get("/screener/discover?sort=recency")
    assert resp.status_code == 200
    names = [item["name"] for item in resp.json()]
    assert "Recency Test Screen" in names


def test_get_share_increments_usage_count(client: TestClient, db: Session) -> None:
    user_a = _create_user(db, "zqcommunity_usage_a@example.com")
    _authed_client(client, user_a)
    created = client.post(
        "/screener/share",
        json={
            "name": "Usage Count Screen",
            "type": "fundamental",
            "query": _QUERY,
            "is_public": True,
        },
    )
    slug = created.json()["share_slug"]

    for _ in range(3):
        client.get(f"/screener/share/{slug}")

    db.expire_all()
    row = db.query(Screen).filter(Screen.share_slug == slug).one()
    assert row.usage_count == 3


def test_discover_feed_survives_a_public_screen_with_no_share_slug(
    client: TestClient, db: Session
) -> None:
    """Regression test for a real incident: a stray debug script once
    left a Screen row with is_public=True, share_slug=None in the dev
    DB, and the feed 500'd for every visitor because that row couldn't
    parse into DiscoverFeedItem's non-nullable share_slug. Reproduces
    the exact row shape directly (this state isn't reachable through
    any real endpoint -- POST /screener/share always assigns a slug
    before a screen can be published) and asserts the feed excludes
    it instead of crashing."""
    user_a = _create_user(db, "zqcommunity_noslug_a@example.com")
    broken = Screen(
        id=uuid_module.uuid4(),
        user_id=user_a.id,
        name="Orphaned public screen",
        type="fundamental",
        query_json=_QUERY,
        is_public=True,
        share_slug=None,
        created_at=dt.datetime.now(dt.UTC),
        updated_at=dt.datetime.now(dt.UTC),
    )
    db.add(broken)
    db.commit()

    resp = client.get("/screener/discover")
    assert resp.status_code == 200
    assert not any(item["name"] == "Orphaned public screen" for item in resp.json())
