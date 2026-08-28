"""
Social login (Google + Apple) via OpenID Connect — Batch 2.

Deliberately dependency-light: uses httpx (already present) for the token
exchange and PyJWT (already present) for id_token verification against each
provider's JWKS. No Authlib. Each provider is fully optional — when its
settings are unset, `is_configured` is False and the router returns 404 for
its routes, so the app runs unchanged without any OAuth credentials.

Security notes:
- `state` (CSRF) and `nonce` (replay) are generated per attempt, carried in a
  short-lived signed cookie, and checked on callback (see the oauth router).
- The id_token signature, issuer, audience and expiry are all verified via
  PyJWT before any claim is trusted; the nonce claim must match.
- Account linking to an existing password account happens ONLY when the
  provider asserts the email is verified — preventing takeover via an
  unverified email.
"""

from __future__ import annotations

import datetime as dt
import logging
import time
from dataclasses import dataclass
from urllib.parse import urlencode

import httpx
import jwt
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import settings
from app.models.users import Account
from app.services.subscription import start_trial

logger = logging.getLogger(__name__)


class OAuthError(Exception):
    """A recoverable OAuth failure (bad state, token exchange failed, etc.)."""


@dataclass(frozen=True)
class Provider:
    name: str
    authorize_url: str
    token_url: str
    jwks_uri: str
    issuer: str
    scope: str
    # Apple returns the id_token via a POST form (response_mode=form_post) and
    # needs a signed-JWT client secret; Google is a plain GET callback.
    response_mode: str  # "query" (Google) | "form_post" (Apple)


PROVIDERS: dict[str, Provider] = {
    "google": Provider(
        name="google",
        authorize_url="https://accounts.google.com/o/oauth2/v2/auth",
        token_url="https://oauth2.googleapis.com/token",
        jwks_uri="https://www.googleapis.com/oauth2/v3/certs",
        issuer="https://accounts.google.com",
        scope="openid email",
        response_mode="query",
    ),
    "apple": Provider(
        name="apple",
        authorize_url="https://appleid.apple.com/auth/authorize",
        token_url="https://appleid.apple.com/auth/token",
        jwks_uri="https://appleid.apple.com/auth/keys",
        issuer="https://appleid.apple.com",
        scope="openid email",
        response_mode="form_post",
    ),
}


def get_provider(name: str) -> Provider | None:
    return PROVIDERS.get(name)


def _client_id(provider: str) -> str | None:
    if provider == "google":
        return settings.google_oauth_client_id
    if provider == "apple":
        return settings.apple_oauth_client_id
    return None


def is_configured(provider: str) -> bool:
    if provider == "google":
        return bool(settings.google_oauth_client_id and settings.google_oauth_client_secret)
    if provider == "apple":
        return bool(
            settings.apple_oauth_client_id
            and settings.apple_oauth_team_id
            and settings.apple_oauth_key_id
            and settings.apple_oauth_private_key
        )
    return False


def redirect_uri(provider: str) -> str:
    base = settings.frontend_base_url.rstrip("/")
    return f"{base}/api/backend/auth/oauth/{provider}/callback"


def authorize_url(provider: str, state: str, nonce: str) -> str:
    p = PROVIDERS[provider]
    params = {
        "client_id": _client_id(provider),
        "redirect_uri": redirect_uri(provider),
        "response_type": "code",
        "scope": p.scope,
        "state": state,
        "nonce": nonce,
    }
    if p.response_mode == "form_post":
        params["response_mode"] = "form_post"
    return f"{p.authorize_url}?{urlencode(params)}"


def _apple_client_secret() -> str:
    """Apple's client secret is a short-lived ES256 JWT signed with the .p8
    key. Regenerated per token exchange (cheap)."""
    now = int(time.time())
    return jwt.encode(
        {
            "iss": settings.apple_oauth_team_id,
            "iat": now,
            "exp": now + 300,
            "aud": "https://appleid.apple.com",
            "sub": settings.apple_oauth_client_id,
        },
        settings.apple_oauth_private_key,
        algorithm="ES256",
        headers={"kid": settings.apple_oauth_key_id},
    )


def _client_secret(provider: str) -> str:
    if provider == "google":
        return settings.google_oauth_client_secret or ""
    if provider == "apple":
        return _apple_client_secret()
    return ""


def exchange_and_verify(provider: str, code: str, nonce: str) -> dict:
    """Exchange the auth code for tokens, verify the id_token, and return
    {"subject", "email", "email_verified"}. Raises OAuthError on any failure."""
    p = PROVIDERS[provider]
    data = {
        "grant_type": "authorization_code",
        "code": code,
        "redirect_uri": redirect_uri(provider),
        "client_id": _client_id(provider),
        "client_secret": _client_secret(provider),
    }
    try:
        with httpx.Client(timeout=10.0) as client:
            resp = client.post(p.token_url, data=data)
    except httpx.HTTPError as exc:
        raise OAuthError(f"token exchange transport error: {exc}") from exc
    if resp.status_code != 200:
        raise OAuthError(f"token exchange failed ({resp.status_code}): {resp.text[:200]}")

    id_token = resp.json().get("id_token")
    if not id_token:
        raise OAuthError("no id_token in token response")

    try:
        signing_key = jwt.PyJWKClient(p.jwks_uri).get_signing_key_from_jwt(id_token)
        claims = jwt.decode(
            id_token,
            signing_key.key,
            algorithms=["RS256"],
            audience=_client_id(provider),
            issuer=p.issuer,
            options={"require": ["exp", "iat", "sub"]},
        )
    except jwt.PyJWTError as exc:
        raise OAuthError(f"id_token verification failed: {exc}") from exc

    if claims.get("nonce") != nonce:
        raise OAuthError("nonce mismatch")

    email = claims.get("email")
    # Providers send email_verified as a bool or the string "true".
    raw_verified = claims.get("email_verified")
    email_verified = raw_verified is True or str(raw_verified).lower() == "true"
    return {"subject": claims["sub"], "email": email, "email_verified": email_verified}


def find_or_create_oauth_user(
    db: Session, provider: str, subject: str, email: str | None, email_verified: bool
) -> tuple[Account, bool]:
    """Resolve the OIDC identity to an Account, creating one if needed.
    Returns (account, created). Linking to an existing password account is
    only done when the provider asserts the email is verified."""
    now = dt.datetime.now(dt.UTC)

    account = db.execute(
        select(Account).where(Account.oauth_provider == provider, Account.oauth_subject == subject)
    ).scalar_one_or_none()
    if account is not None:
        return account, False

    if not email:
        # Without an email we can't create a usable account (it's the unique
        # identity users log in with elsewhere and where receipts go).
        raise OAuthError("provider returned no email; cannot create an account")

    existing = db.execute(select(Account).where(Account.email == email)).scalar_one_or_none()
    if existing is not None:
        if not email_verified:
            # Refuse to auto-link an existing account on an unverified email —
            # that's the account-takeover vector. Send them to a password login.
            raise OAuthError(
                "An account with this email already exists — sign in with your password."
            )
        # Provider-verified email: link this identity to the existing account
        # (if it has none yet) and trust the email as verified.
        if existing.oauth_provider is None:
            existing.oauth_provider = provider
            existing.oauth_subject = subject
        existing.email_verified = True
        db.commit()
        return existing, False

    account = Account(
        email=email,
        password_hash=None,
        oauth_provider=provider,
        oauth_subject=subject,
        email_verified=True,  # the provider verified it
        created_at=now,
        consent_given_at=now,
        consent_version="oauth",
    )
    db.add(account)
    db.flush()
    start_trial(db, account)
    db.commit()
    return account, True
