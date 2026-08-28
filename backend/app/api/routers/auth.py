"""
Auth endpoints: signup, login, logout, refresh, email verification,
password reset. See docs/BUILD_PLAN.md Prompt 2 for the full spec this
implements — access/refresh tokens via httpOnly secure cookies (never
localStorage), rate limiting on login/signup/password-reset specifically,
time-limited single-use reset tokens, and audit logging with suspicious-
pattern flagging on failed logins.

Deliberately NOT using `from __future__ import annotations` here, unlike
most other modules in this codebase: slowapi's `@limiter.limit(...)`
wraps the endpoint via `functools.wraps`, which copies the (would-be
deferred, stringified) annotations onto a wrapper function that lives in
slowapi's own module namespace. FastAPI then can't resolve a string like
'SignupRequest' back to the real class — it looks it up in slowapi's
globals, not this module's — and silently falls back to treating the
body param as a query param (real symptom hit and fixed: signup/login
returned 422 "field required" for a param named "body"). Keeping
annotations eager here sidesteps that entirely. If a future endpoint in
this file needs a forward reference, use a quoted string on just that
annotation instead of the module-wide future import.
"""

import logging
from datetime import UTC, datetime, timedelta

from fastapi import APIRouter, Depends, HTTPException, Request, Response, status
from sqlalchemy import delete, select, update
from sqlalchemy.orm import Session

from app.api.deps import get_client_ip, get_current_user, get_db, verify_csrf
from app.core.config import settings
from app.core.cookies import (
    REFRESH_TOKEN_COOKIE,
    clear_auth_cookies,
    set_auth_cookies,
)
from app.core.security import (
    create_access_token,
    generate_csrf_token,
    generate_opaque_token,
    hash_opaque_token,
    hash_password,
    needs_rehash,
    verify_password,
)
from app.models.users import Account, PasswordResetToken, RefreshToken
from app.schemas.auth import (
    LoginRequest,
    MessageResponse,
    PasswordResetConfirmRequest,
    PasswordResetRequest,
    SignupRequest,
    UserPublic,
)
from app.services import audit, email
from app.services.rate_limit import limiter
from app.services.subscription import effective_tier as compute_effective_tier
from app.services.subscription import start_trial

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/auth", tags=["auth"])

# Pre-computed dummy hash so login always runs Argon2 verify regardless
# of whether the account exists — eliminates the timing side-channel
# that would otherwise let an attacker distinguish "no such account"
# from "wrong password" by measuring response time.
_DUMMY_ARGON2_HASH = hash_password("timing-equalization-dummy")


def _issue_session(db: Session, request: Request, response: Response, account: Account) -> None:
    """Creates a refresh token row, issues fresh access/refresh/csrf
    cookies. Shared by signup, login, and refresh."""

    # Prune expired tokens globally so the table doesn't grow unbounded
    db.execute(delete(RefreshToken).where(RefreshToken.expires_at < datetime.now(UTC)))
    raw_refresh = generate_opaque_token()
    db.add(
        RefreshToken(
            user_id=account.id,
            token_hash=hash_opaque_token(raw_refresh),
            expires_at=datetime.now(UTC) + timedelta(days=settings.refresh_token_ttl_days),
        )
    )
    db.commit()

    access_token = create_access_token(user_id=account.id, is_admin=account.is_admin)
    set_auth_cookies(
        request,
        response,
        access_token=access_token,
        refresh_token=raw_refresh,
        csrf_token=generate_csrf_token(),
    )


@router.post("/signup", response_model=UserPublic, status_code=status.HTTP_201_CREATED)
@limiter.limit(settings.rate_limit_signup)
def signup(
    request: Request, body: SignupRequest, response: Response, db: Session = Depends(get_db)
) -> Account:
    existing = db.execute(select(Account).where(Account.email == body.email)).scalar_one_or_none()
    if existing is not None:
        # Same response either way at the HTTP layer would leak less, but
        # a 409 here is standard and the email itself isn't secret the way
        # a password is — this matches common practice, unlike password
        # reset below where enumeration matters more.
        raise HTTPException(status.HTTP_409_CONFLICT, "An account with this email already exists")

    account = Account(
        email=body.email,
        password_hash=hash_password(body.password),
        created_at=datetime.now(UTC),
        consent_given_at=datetime.now(UTC),
        consent_version=body.consent_version,
    )
    db.add(account)
    db.flush()  # populate account.id before using it below

    verify_token = generate_opaque_token()
    # Reuses PasswordResetToken's shape (hash + expiry + single-use) for
    # the email-verification token too, via a distinct event_type on the
    # audit log rather than a second near-identical table.
    db.add(
        PasswordResetToken(
            user_id=account.id,
            token_hash=hash_opaque_token(f"verify:{verify_token}"),
            expires_at=datetime.now(UTC)
            + timedelta(hours=settings.email_verification_token_ttl_hours),
        )
    )
    db.commit()
    db.refresh(account)

    start_trial(db, account)

    _issue_session(db, request, response, account)
    audit.record_event(
        db,
        event_type="signup",
        user_id=account.id,
        ip_address=get_client_ip(request),
    )

    verify_url = f"{settings.frontend_base_url}/verify-email?token={verify_token}"
    try:
        email.send_verification_email(to=account.email, verify_url=verify_url)
    except Exception:
        logger.exception("Failed to send verification email to %s", account.email)

    return account


@router.post("/login", response_model=UserPublic)
@limiter.limit(settings.rate_limit_login)
def login(
    request: Request, body: LoginRequest, response: Response, db: Session = Depends(get_db)
) -> Account:
    ip = get_client_ip(request)
    account: Account | None = db.execute(
        select(Account).where(Account.email == body.email)
    ).scalar_one_or_none()

    pw_valid = verify_password(
        body.password, account.password_hash if account is not None else _DUMMY_ARGON2_HASH
    )
    if account is None or not pw_valid:
        audit.record_event(
            db,
            event_type="failed_login",
            user_id=account.id if account else None,
            ip_address=ip,
            details={"email": body.email},
        )
        if account is not None and audit.is_suspicious(db, ip_address=ip, email=body.email):
            audit.record_event(
                db,
                event_type="suspicious_login_pattern",
                user_id=account.id,
                ip_address=ip,
                details={"email": body.email},
            )
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Incorrect email or password")

    if not account.is_active:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "This account has been deactivated")

    if needs_rehash(account.password_hash):
        account.password_hash = hash_password(body.password)

    _issue_session(db, request, response, account)
    audit.record_event(db, event_type="login", user_id=account.id, ip_address=ip)
    db.commit()
    return account


@router.post("/logout", response_model=MessageResponse, dependencies=[Depends(verify_csrf)])
def logout(
    request: Request,
    response: Response,
    db: Session = Depends(get_db),
    user: Account = Depends(get_current_user),
) -> MessageResponse:
    raw_refresh = request.cookies.get(REFRESH_TOKEN_COOKIE)
    if raw_refresh:
        token_hash = hash_opaque_token(raw_refresh)
        token_row = db.execute(
            select(RefreshToken).where(RefreshToken.token_hash == token_hash)
        ).scalar_one_or_none()
        if token_row is not None:
            token_row.revoked_at = datetime.now(UTC)
            db.commit()

    clear_auth_cookies(request, response)
    audit.record_event(db, event_type="logout", user_id=user.id, ip_address=get_client_ip(request))
    return MessageResponse(message="Logged out")


@router.post("/refresh", response_model=UserPublic, dependencies=[Depends(verify_csrf)])
def refresh(request: Request, response: Response, db: Session = Depends(get_db)) -> Account:
    unauthorized = HTTPException(status.HTTP_401_UNAUTHORIZED, "Invalid or expired refresh token")
    raw_refresh = request.cookies.get(REFRESH_TOKEN_COOKIE)
    if not raw_refresh:
        raise unauthorized

    token_hash = hash_opaque_token(raw_refresh)
    token_row = db.execute(
        select(RefreshToken).where(RefreshToken.token_hash == token_hash)
    ).scalar_one_or_none()

    now = datetime.now(UTC)
    if (
        token_row is None
        or token_row.revoked_at is not None
        or token_row.expires_at.replace(tzinfo=UTC) < now
    ):
        raise unauthorized

    account: Account | None = db.get(Account, token_row.user_id)
    if account is None or not account.is_active:
        raise unauthorized

    # Rotate: revoke the presented refresh token, issue a brand new pair.
    # Limits the blast radius of a leaked refresh token to a single use.
    token_row.revoked_at = now
    db.commit()
    _issue_session(db, request, response, account)
    return account


@router.get("/verify-email", response_model=MessageResponse)
def verify_email(token: str, db: Session = Depends(get_db)) -> MessageResponse:
    token_hash = hash_opaque_token(f"verify:{token}")
    row = db.execute(
        select(PasswordResetToken).where(PasswordResetToken.token_hash == token_hash)
    ).scalar_one_or_none()

    now = datetime.now(UTC)
    if row is None or row.used_at is not None or row.expires_at.replace(tzinfo=UTC) < now:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Invalid or expired verification link")

    account = db.get(Account, row.user_id)
    if account is None:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Invalid or expired verification link")

    account.email_verified = True
    row.used_at = now
    db.commit()
    return MessageResponse(message="Email verified")


@router.post(
    "/resend-verification",
    response_model=MessageResponse,
    dependencies=[Depends(verify_csrf)],
)
@limiter.limit(settings.rate_limit_password_reset)
def resend_verification(
    request: Request,
    db: Session = Depends(get_db),
    user: Account = Depends(get_current_user),
) -> MessageResponse:
    """Re-send the email-verification link to the signed-in user. Idempotent:
    a no-op message if already verified. Rate-limited like password reset so it
    can't be used to spam an inbox."""
    if user.email_verified:
        return MessageResponse(message="Your email is already verified.")

    verify_token = generate_opaque_token()
    db.add(
        PasswordResetToken(
            user_id=user.id,
            token_hash=hash_opaque_token(f"verify:{verify_token}"),
            expires_at=datetime.now(UTC)
            + timedelta(hours=settings.email_verification_token_ttl_hours),
        )
    )
    db.commit()

    verify_url = f"{settings.frontend_base_url}/verify-email?token={verify_token}"
    try:
        email.send_verification_email(to=user.email, verify_url=verify_url)
    except Exception:
        logger.exception("Failed to resend verification email to %s", user.email)

    audit.record_event(
        db,
        event_type="resend_verification",
        user_id=user.id,
        ip_address=get_client_ip(request),
    )
    return MessageResponse(message="Verification email sent — check your inbox.")


@router.post("/password-reset/request", response_model=MessageResponse)
@limiter.limit(settings.rate_limit_password_reset)
def request_password_reset(
    request: Request, body: PasswordResetRequest, db: Session = Depends(get_db)
) -> MessageResponse:
    account = db.execute(select(Account).where(Account.email == body.email)).scalar_one_or_none()

    # Always return the same response whether or not the email exists —
    # unlike signup's 409, leaking "this email doesn't have an account"
    # here would let an attacker enumerate registered emails via the
    # password-reset flow specifically.
    if account is not None:
        raw_token = generate_opaque_token()
        db.add(
            PasswordResetToken(
                user_id=account.id,
                token_hash=hash_opaque_token(raw_token),
                expires_at=datetime.now(UTC)
                + timedelta(minutes=settings.password_reset_token_ttl_minutes),
            )
        )
        db.commit()
        reset_url = f"{settings.frontend_base_url}/reset-password?token={raw_token}"
        try:
            email.send_password_reset_email(to=account.email, reset_url=reset_url)
        except Exception:
            logger.exception("Failed to send password reset email to %s", account.email)
        audit.record_event(
            db,
            event_type="password_reset_requested",
            user_id=account.id,
            ip_address=get_client_ip(request),
        )

    return MessageResponse(
        message="If an account with that email exists, a reset link has been sent."
    )


@router.post("/password-reset/confirm", response_model=MessageResponse)
def confirm_password_reset(
    request: Request, body: PasswordResetConfirmRequest, db: Session = Depends(get_db)
) -> MessageResponse:
    token_hash = hash_opaque_token(body.token)
    row = db.execute(
        select(PasswordResetToken).where(PasswordResetToken.token_hash == token_hash)
    ).scalar_one_or_none()

    now = datetime.now(UTC)
    if row is None or row.used_at is not None or row.expires_at.replace(tzinfo=UTC) < now:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Invalid or expired reset link")

    account = db.get(Account, row.user_id)
    if account is None:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Invalid or expired reset link")

    account.password_hash = hash_password(body.new_password)
    row.used_at = now

    # Revoke every existing refresh token for this account — a password
    # reset should end every other session, not just this request.
    db.execute(
        update(RefreshToken)
        .where(RefreshToken.user_id == account.id, RefreshToken.revoked_at.is_(None))
        .values(revoked_at=now)
    )

    db.commit()
    audit.record_event(
        db,
        event_type="password_changed",
        user_id=account.id,
        ip_address=get_client_ip(request),
    )
    return MessageResponse(message="Password has been reset")


@router.get("/me", response_model=UserPublic)
def me(user: Account = Depends(get_current_user)) -> UserPublic:
    return UserPublic.model_validate(user, from_attributes=True).model_copy(
        update={"effective_tier": compute_effective_tier(user)}
    )
