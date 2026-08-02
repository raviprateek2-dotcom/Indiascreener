"""
Per-user data isolation — the specific verification docs/BUILD_PLAN.md
Prompt 2 calls for: two real accounts, authenticated as one, attempt to
read/modify the other's data by id, confirm it's rejected. Uses the
minimal watchlist endpoints (app/api/routers/watchlist.py) since that's
the CRUD surface that exists at this stage; the isolation mechanism being
tested (query-level `user_id ==` filtering) is the same one every later
per-user table (alerts, screens, portfolio) will reuse.

`client` is depended on (but its requests aren't used directly) purely to
trigger conftest.py's dependency-override setup, so `client_a`/`client_b`
below — separate TestClient instances with separate cookie jars, i.e. two
genuinely distinct authenticated identities — share the same
transactional db session and get torn down together.
"""

from __future__ import annotations

from fastapi.testclient import TestClient

from app.core.cookies import CSRF_COOKIE, CSRF_HEADER
from app.main import app


def _signup_and_add_watchlist_item(client: TestClient, email: str, symbol: str) -> int:
    signup_response = client.post(
        "/auth/signup",
        json={
            "email": email,
            "password": "correct-horse-battery-staple",
            "consent_given": True,
            "consent_version": "v1",
        },
    )
    assert signup_response.status_code == 201, signup_response.text

    csrf = client.cookies.get(CSRF_COOKIE)
    add_response = client.post(
        "/watchlist", json={"symbol": symbol}, headers={CSRF_HEADER: csrf}
    )
    assert add_response.status_code == 201, add_response.text
    return add_response.json()["id"]


def test_cross_user_watchlist_delete_is_rejected(client: TestClient) -> None:
    client_a = TestClient(app)
    client_b = TestClient(app)

    item_id = _signup_and_add_watchlist_item(client_a, "userA@example.com", "TCS")
    _signup_and_add_watchlist_item(client_b, "userB@example.com", "INFY")

    csrf_b = client_b.cookies.get(CSRF_COOKIE)
    # User B attempts to delete user A's watchlist item by id.
    response = client_b.delete(f"/watchlist/{item_id}", headers={CSRF_HEADER: csrf_b})
    assert response.status_code == 404  # rejected, not a silent no-op

    # Confirm it's genuinely still there from A's perspective.
    list_response = client_a.get("/watchlist")
    assert list_response.status_code == 200
    assert any(item["id"] == item_id for item in list_response.json())


def test_cross_user_watchlist_read_only_shows_own_items(client: TestClient) -> None:
    client_a = TestClient(app)
    client_b = TestClient(app)

    _signup_and_add_watchlist_item(client_a, "userC@example.com", "TCS")
    _signup_and_add_watchlist_item(client_b, "userD@example.com", "INFY")

    list_a = client_a.get("/watchlist").json()
    list_b = client_b.get("/watchlist").json()

    assert {item["symbol"] for item in list_a} == {"TCS"}
    assert {item["symbol"] for item in list_b} == {"INFY"}
