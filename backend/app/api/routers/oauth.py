"""
Social-login routes (Google + Apple) — Batch 2.

Full-page OAuth/OIDC redirect flow, reached through the frontend proxy at
/api/backend/auth/oauth/<provider>/*. The heavy lifting (authorize URL, token
exchange, id_token verification, account linking) lives in
app/services/oauth.py; this module owns the HTTP dance: the signed state/nonce
cookie, the provider redirect, and issuing the same httpOnly session cookies a
password login would (via auth._issue_session).

Providers with no configured credentials return 404, so nothing here is
reachable until the user sets up an OAuth client.
"""

from __future__ import annotations

import logging
from datetime import UTC, datetime, timedelta
from urllib.parse import parse_qs

import jwt
from fastapi import APIRouter, Depends, HTTPException, Request, status
from fastapi.responses import RedirectResponse
from sqlalchemy.orm import Session

from app.api.deps import get_db
from app.api.routers.auth import _issue_session
from app.core.config import settings
from app.core.security import generate_opaque_token
from app.services import oauth

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/auth/oauth", tags=["oauth"])

_STATE_COOKIE = "oauth_state"
_STATE_TTL_SECONDS = 600


def _require_configured(provider: str) -> None:
    if oauth.get_provider(provider) is None or not oauth.is_configured(provider):
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Unknown or unconfigured provider")


def _encode_state(provider: str, state: str, nonce: str) -> str:
    return jwt.encode(
        {
            "p": provider,
            "s": state,
            "n": nonce,
            "exp": datetime.now(UTC) + timedelta(seconds=_STATE_TTL_SECONDS),
        },
        settings.jwt_secret,
        algorithm="HS256",
    )


def _login_redirect(error: str) -> RedirectResponse:
    base = settings.frontend_base_url.rstrip("/")
    return RedirectResponse(f"{base}/login?error={error}", status_code=302)


@router.get("/providers")
def oauth_providers() -> dict:
    """Which social providers are actually configured, so the frontend only
    renders buttons that will work. Public — reveals no secrets."""
    return {"providers": [name for name in oauth.PROVIDERS if oauth.is_configured(name)]}


@router.get("/{provider}/start")
def oauth_start(provider: str) -> RedirectResponse:
    _require_configured(provider)
    state = generate_opaque_token()
    nonce = generate_opaque_token()
    resp = RedirectResponse(oauth.authorize_url(provider, state, nonce), status_code=302)
    # Apple's form_post callback is a cross-site POST, on which a Lax cookie is
    # NOT sent — so in production (https) the state cookie is SameSite=None to
    # survive both providers; dev falls back to Lax (real OAuth needs https
    # redirect URIs anyway, so this only affects local no-op testing).
    secure = settings.is_production
    resp.set_cookie(
        _STATE_COOKIE,
        _encode_state(provider, state, nonce),
        max_age=_STATE_TTL_SECONDS,
        httponly=True,
        secure=secure,
        samesite="none" if secure else "lax",
        path="/",
    )
    return resp


@router.get("/{provider}/callback")
def oauth_callback_get(
    provider: str,
    request: Request,
    code: str | None = None,
    state: str | None = None,
    db: Session = Depends(get_db),
) -> RedirectResponse:
    return _handle_callback(provider, request, code, state, db)


@router.post("/{provider}/callback")
async def oauth_callback_post(
    provider: str,
    request: Request,
    db: Session = Depends(get_db),
) -> RedirectResponse:
    # Apple posts the result as application/x-www-form-urlencoded
    # (response_mode=form_post). Parse it directly rather than via FastAPI's
    # Form(), which would pull in python-multipart just for this one route.
    raw = (await request.body()).decode("utf-8", "ignore")
    parsed = parse_qs(raw)
    code = (parsed.get("code") or [None])[0]
    state = (parsed.get("state") or [None])[0]
    return _handle_callback(provider, request, code, state, db)


def _handle_callback(
    provider: str, request: Request, code: str | None, state: str | None, db: Session
) -> RedirectResponse:
    _require_configured(provider)
    if not code or not state:
        return _login_redirect("oauth")

    raw_state = request.cookies.get(_STATE_COOKIE)
    if not raw_state:
        return _login_redirect("oauth")
    try:
        decoded = jwt.decode(raw_state, settings.jwt_secret, algorithms=["HS256"])
    except jwt.PyJWTError:
        return _login_redirect("oauth")
    if decoded.get("p") != provider or decoded.get("s") != state:
        return _login_redirect("oauth")

    try:
        info = oauth.exchange_and_verify(provider, code, decoded["n"])
        account, _created = oauth.find_or_create_oauth_user(
            db, provider, info["subject"], info["email"], info["email_verified"]
        )
    except oauth.OAuthError as exc:
        logger.warning("oauth callback failed for %s: %s", provider, exc)
        return _login_redirect("oauth")

    if not account.is_active:
        return _login_redirect("deactivated")

    base = settings.frontend_base_url.rstrip("/")
    success = RedirectResponse(f"{base}/", status_code=302)
    _issue_session(db, request, success, account)
    success.delete_cookie(_STATE_COOKIE, path="/")
    return success
