"""
Transactional email via Resend, with an explicit dev-only console
fallback when RESEND_API_KEY isn't set — so local development isn't
blocked on a provider being configured. The fallback is loud on purpose
(a clearly-labeled log line, not a silent no-op) so it's never mistaken
for a real send, and it refuses to run at all in production.
"""

from __future__ import annotations

import logging

import resend

from app.core.config import settings
from app.core.disclaimers import SCREENING_DISCLAIMER

logger = logging.getLogger("app.email")


def send_email(*, to: str, subject: str, html: str, text: str) -> None:
    if not settings.resend_api_key:
        if settings.is_production:
            raise RuntimeError(
                "RESEND_API_KEY is not set in production — refusing to silently "
                "drop a transactional email. Set it in the environment."
            )
        logger.warning(
            "[DEV-ONLY EMAIL FALLBACK — RESEND_API_KEY not set, nothing was "
            "actually sent]\nTo: %s\nSubject: %s\n%s",
            to,
            subject,
            text,
        )
        return

    resend.api_key = settings.resend_api_key
    resend.Emails.send(
        {
            "from": settings.email_from_address,
            "to": [to],
            "subject": subject,
            "html": html,
            "text": text,
        }
    )


def send_verification_email(*, to: str, verify_url: str) -> None:
    ttl_hours = settings.email_verification_token_ttl_hours
    send_email(
        to=to,
        subject="Verify your IndiScreener account",
        html=(
            f"<p>Confirm your email to activate your IndiScreener account:</p>"
            f'<p><a href="{verify_url}">{verify_url}</a></p>'
            f"<p>This link expires in {ttl_hours} hours. If you didn't create "
            f"this account, ignore this email.</p>"
        ),
        text=f"Confirm your email: {verify_url}",
    )


def send_alert_digest_email(*, to: str, lines: list[str], manage_url: str | None = None) -> None:
    """
    One email per user per run, listing everything that fired -- not one
    email per alert. A user watching twenty companies on a volatile day
    would otherwise get twenty separate emails, which is the kind of
    volume that trains people to filter the sender.

    The body states what happened and stops. No "act now", no countdown,
    no "you're missing out" -- BUILD_PLAN Prompt 7 rules out
    compulsive-engagement patterns, and an alert email is where they
    would be most tempting. `disclaimers.SCREENING_DISCLAIMER` travels
    with it for the same reason it's on every screening page: this is a
    signal about a security leaving our system.
    """
    manage_url = manage_url or f"{settings.frontend_base_url}/alerts"
    count = len(lines)
    subject = f"{count} IndiScreener alert{'s' if count != 1 else ''}"
    items = "".join(f"<li>{line}</li>" for line in lines)
    send_email(
        to=to,
        subject=subject,
        html=(
            f"<p>These alerts you set have been met:</p>"
            f"<ul>{items}</ul>"
            f'<p><a href="{manage_url}">Manage or remove these alerts</a></p>'
            f"<p style='color:#666;font-size:12px'>{SCREENING_DISCLAIMER}</p>"
        ),
        text=(
            "These alerts you set have been met:\n\n"
            + "\n".join(f"- {line}" for line in lines)
            + f"\n\nManage or remove these alerts: {manage_url}\n\n{SCREENING_DISCLAIMER}"
        ),
    )


def send_password_reset_email(*, to: str, reset_url: str) -> None:
    send_email(
        to=to,
        subject="Reset your IndiScreener password",
        html=(
            f"<p>Reset your password:</p>"
            f'<p><a href="{reset_url}">{reset_url}</a></p>'
            f"<p>This link is single-use and expires shortly. If you didn't "
            f"request this, you can safely ignore this email — your password "
            f"hasn't been changed.</p>"
        ),
        text=f"Reset your password: {reset_url}",
    )
