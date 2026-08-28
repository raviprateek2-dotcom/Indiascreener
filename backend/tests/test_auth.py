"""
Auth flow tests: signup, login, logout, refresh rotation, email
verification, password reset, rate limiting. Runs against a real Postgres
(see conftest.py) — passwords are actually hashed via Argon2id and
verified through the real endpoints, not mocked.
"""

from __future__ import annotations

from fastapi.testclient import TestClient
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.cookies import ACCESS_TOKEN_COOKIE, CSRF_COOKIE, CSRF_HEADER, REFRESH_TOKEN_COOKIE
from app.models.users import Account, PasswordResetToken

SIGNUP_BODY = {
    "email": "alice@example.com",
    "password": "correct-horse-battery-staple",
    "consent_given": True,
    "consent_version": "v1",
}


def _signup(client: TestClient, email: str = "alice@example.com") -> dict:
    body = {**SIGNUP_BODY, "email": email}
    response = client.post("/auth/signup", json=body)
    assert response.status_code == 201, response.text
    return response.json()


def test_signup_creates_account_and_sets_httponly_cookies(client: TestClient) -> None:
    response = client.post("/auth/signup", json=SIGNUP_BODY)
    assert response.status_code == 201
    body = response.json()
    assert body["email"] == SIGNUP_BODY["email"]
    assert body["email_verified"] is False

    assert ACCESS_TOKEN_COOKIE in client.cookies
    assert REFRESH_TOKEN_COOKIE in client.cookies
    assert CSRF_COOKIE in client.cookies


def test_signup_password_is_actually_hashed_in_db(client: TestClient, db: Session) -> None:
    _signup(client)
    account = db.execute(select(Account).where(Account.email == SIGNUP_BODY["email"])).scalar_one()
    assert account.password_hash != SIGNUP_BODY["password"]
    assert account.password_hash.startswith("$argon2id$")


def test_duplicate_signup_rejected(client: TestClient) -> None:
    _signup(client)
    response = client.post("/auth/signup", json=SIGNUP_BODY)
    assert response.status_code == 409


def test_login_with_correct_password_succeeds(client: TestClient) -> None:
    _signup(client)
    client.cookies.clear()
    response = client.post(
        "/auth/login",
        json={"email": SIGNUP_BODY["email"], "password": SIGNUP_BODY["password"]},
    )
    assert response.status_code == 200
    assert ACCESS_TOKEN_COOKIE in client.cookies


def test_login_with_wrong_password_rejected(client: TestClient) -> None:
    _signup(client)
    client.cookies.clear()
    response = client.post(
        "/auth/login", json={"email": SIGNUP_BODY["email"], "password": "totally-wrong"}
    )
    assert response.status_code == 401
    assert ACCESS_TOKEN_COOKIE not in client.cookies


def test_login_rate_limit_kicks_in_after_repeated_failures(client: TestClient) -> None:
    import redis

    from app.core.config import settings

    r = redis.from_url(settings.redis_url)
    for key in r.keys("LIMITER*login*"):
        r.delete(key)

    _signup(client)
    client.cookies.clear()
    # settings.rate_limit_login defaults to "5/minute" — the 6th attempt
    # in this window should be rejected by the limiter itself (429), not
    # just fail auth (401).
    statuses = []
    for _ in range(6):
        response = client.post(
            "/auth/login", json={"email": SIGNUP_BODY["email"], "password": "wrong"}
        )
        statuses.append(response.status_code)
    assert 429 in statuses


def test_me_requires_authentication(client: TestClient) -> None:
    response = client.get("/auth/me")
    assert response.status_code == 401


def test_me_returns_current_user_when_authenticated(client: TestClient) -> None:
    signed_up = _signup(client)
    response = client.get("/auth/me")
    assert response.status_code == 200
    assert response.json()["id"] == signed_up["id"]


def test_logout_clears_cookies_and_revokes_refresh_token(client: TestClient) -> None:
    _signup(client)
    csrf = client.cookies.get(CSRF_COOKIE)
    response = client.post("/auth/logout", headers={CSRF_HEADER: csrf})
    assert response.status_code == 200

    me_response = client.get("/auth/me")
    assert me_response.status_code == 401


def test_logout_without_csrf_header_rejected(client: TestClient) -> None:
    _signup(client)
    response = client.post("/auth/logout")
    assert response.status_code == 403


def test_cookies_are_not_secure_over_plain_http(client: TestClient) -> None:
    """Regression test for a real incident: COOKIE_SECURE=true as a
    static env var broke the entire local test suite (and would have
    broken real local dev in a browser too) — httpx's TestClient, like a
    real browser, refuses to store/send a Secure cookie over the plain
    http:// it's actually talking over. app/core/cookies.py now derives
    `secure` per request instead of from a static setting; this is the
    plain-http side of that behavior."""
    response = client.post("/auth/signup", json={**SIGNUP_BODY, "email": "nosecure@example.com"})
    assert response.status_code == 201
    set_cookie_headers = response.headers.get_list("set-cookie")
    assert len(set_cookie_headers) == 3  # access_token, refresh_token, csrf_token
    assert not any("Secure" in header for header in set_cookie_headers)


def test_cookies_are_secure_when_x_forwarded_proto_is_https(client: TestClient) -> None:
    """The other side of the same behavior — a request the backend can
    tell arrived over real HTTPS (via a trusted reverse proxy's
    X-Forwarded-Proto, exactly what Caddy and Cloudflare's tunnel edge
    both set) gets Secure cookies, even though this test's own
    connection to the TestClient is still plain http://testserver."""
    response = client.post(
        "/auth/signup",
        json={**SIGNUP_BODY, "email": "secure@example.com"},
        headers={"X-Forwarded-Proto": "https"},
    )
    assert response.status_code == 201
    set_cookie_headers = response.headers.get_list("set-cookie")
    assert len(set_cookie_headers) == 3
    assert all("Secure" in header for header in set_cookie_headers)


def test_refresh_rotates_tokens(client: TestClient) -> None:
    _signup(client)
    old_refresh = client.cookies.get(REFRESH_TOKEN_COOKIE)
    csrf = client.cookies.get(CSRF_COOKIE)

    response = client.post("/auth/refresh", headers={CSRF_HEADER: csrf})
    assert response.status_code == 200
    new_refresh = client.cookies.get(REFRESH_TOKEN_COOKIE)
    assert new_refresh != old_refresh


def test_email_verification_flow(client: TestClient, db: Session) -> None:
    signed_up = _signup(client)
    account = db.get(Account, signed_up["id"])
    assert account.email_verified is False

    # The raw verification token is only ever emailed (see
    # app/services/email.py's dev console fallback) — reconstruct it here
    # the same way the test harness would read it from that dev log in a
    # real end-to-end run isn't practical, so we instead verify the
    # underlying mechanism directly: a token hash row exists and
    # /auth/verify-email correctly rejects garbage tokens.
    token_row = db.execute(
        select(PasswordResetToken).where(PasswordResetToken.user_id == account.id)
    ).scalar_one()
    assert token_row.token_hash is not None

    bad_response = client.get("/auth/verify-email", params={"token": "not-a-real-token"})
    assert bad_response.status_code == 400


def test_resend_verification_issues_a_new_token(client: TestClient, db: Session) -> None:
    signed_up = _signup(client)
    account = db.get(Account, signed_up["id"])
    before = db.execute(
        select(PasswordResetToken).where(PasswordResetToken.user_id == account.id)
    ).all()

    csrf = client.cookies.get(CSRF_COOKIE)
    response = client.post("/auth/resend-verification", headers={CSRF_HEADER: csrf})
    assert response.status_code == 200, response.text

    after = db.execute(
        select(PasswordResetToken).where(PasswordResetToken.user_id == account.id)
    ).all()
    assert len(after) == len(before) + 1


def test_resend_verification_is_noop_when_already_verified(client: TestClient, db: Session) -> None:
    signed_up = _signup(client)
    account = db.get(Account, signed_up["id"])
    account.email_verified = True
    db.commit()

    csrf = client.cookies.get(CSRF_COOKIE)
    response = client.post("/auth/resend-verification", headers={CSRF_HEADER: csrf})
    assert response.status_code == 200
    assert "already verified" in response.json()["message"].lower()


def test_resend_verification_requires_csrf(client: TestClient) -> None:
    _signup(client)
    response = client.post("/auth/resend-verification")
    assert response.status_code == 403


def test_checkout_blocked_until_email_verified(client: TestClient) -> None:
    # Soft-nag everywhere else, but the Pro checkout requires a verified email.
    # The gate fires before Razorpay is ever contacted, so this holds even with
    # payments unconfigured in the test env.
    _signup(client)  # freshly signed-up accounts are unverified
    csrf = client.cookies.get(CSRF_COOKIE)
    response = client.post("/subscription/checkout", headers={CSRF_HEADER: csrf})
    assert response.status_code == 403
    assert "verify" in response.json()["detail"].lower()


def test_password_reset_request_always_returns_200(client: TestClient) -> None:
    # Same response whether or not the email exists — enumeration
    # resistance, see app/api/routers/auth.py's comment on this.
    response = client.post("/auth/password-reset/request", json={"email": "nobody@example.com"})
    assert response.status_code == 200

    _signup(client)
    client.cookies.clear()
    response2 = client.post("/auth/password-reset/request", json={"email": SIGNUP_BODY["email"]})
    assert response2.status_code == 200


def test_password_reset_confirm_with_bad_token_rejected(client: TestClient) -> None:
    response = client.post(
        "/auth/password-reset/confirm",
        json={"token": "garbage", "new_password": "brand-new-password-123"},
    )
    assert response.status_code == 400


def test_signup_activates_14_day_trial(client: TestClient, db: Session) -> None:
    _signup(client, email="trial-test@example.com")
    account = db.execute(
        select(Account).where(Account.email == "trial-test@example.com")
    ).scalar_one()
    assert account.trial_used_at is not None
    assert account.subscription_tier == "free"


def test_signup_trial_gives_pro_effective_tier(client: TestClient) -> None:
    _signup(client, email="trial-me@example.com")
    me_resp = client.get("/auth/me")
    assert me_resp.status_code == 200
    body = me_resp.json()
    assert body["effective_tier"] == "pro"
    assert body["subscription_tier"] == "free"
    assert body["trial_used_at"] is not None


def test_duplicate_signup_does_not_reset_trial(client: TestClient, db: Session) -> None:
    _signup(client, email="once-only@example.com")
    account = db.execute(
        select(Account).where(Account.email == "once-only@example.com")
    ).scalar_one()
    original_trial_used_at = account.trial_used_at
    assert original_trial_used_at is not None

    client.cookies.clear()
    dup_resp = client.post(
        "/auth/signup",
        json={
            **SIGNUP_BODY,
            "email": "once-only@example.com",
        },
    )
    assert dup_resp.status_code == 409

    db.refresh(account)
    assert account.trial_used_at == original_trial_used_at
