"""
Messaging alert channels (Telegram + WhatsApp) — BUILD_PLAN Prompt 20 remainder.

Two outbound push channels for triggered alerts, both following the exact
gating posture of app/services/push.py: if the channel isn't configured,
sending is a logged no-op that returns False rather than raising, so local
dev and production are never blocked on credentials that may not exist yet.

  * **Telegram** — free. Needs a bot token from @BotFather
    (settings.telegram_bot_token) and the recipient's numeric chat_id
    (obtained when the user starts a chat with the bot; stored on
    accounts.telegram_chat_id). One HTTPS POST per message.

  * **WhatsApp** — paid, per-conversation, via Meta's WhatsApp Cloud API.
    Deliberately left inert until the unit economics justify funding it
    (this is the "gated on a real cost" decision recorded in
    app/services/alerts.py). Needs an access token + phone-number id
    (settings.whatsapp_access_token / whatsapp_phone_number_id) and the
    recipient's E.164 phone (accounts.whatsapp_phone).

Like push/email, these do real network I/O and so are only ever called
from the worker's alert-evaluation job, never a live user request path
(CLAUDE.md rule 5, generalised beyond IndianAPI).
"""

from __future__ import annotations

import logging
import re

import httpx

from app.core.config import settings

logger = logging.getLogger("app.messaging")

# Telegram caps a message at 4096 chars; WhatsApp body text at 4096 too.
# Keep well under so a long condition description never trips a 400.
MAX_MESSAGE_LENGTH = 1000
_TIMEOUT_SECONDS = 10.0

# A Telegram chat_id is an integer (can be negative for groups); a WhatsApp
# recipient is an E.164 number. Validate the shapes at the boundary so a
# malformed value never reaches the send path or the DB.
_TELEGRAM_CHAT_ID_RE = re.compile(r"^-?\d{1,32}$")
_E164_DIGITS_RE = re.compile(r"^\d{8,15}$")


class InvalidChannelTarget(ValueError):
    """A user-supplied Telegram chat_id or WhatsApp phone was malformed."""


def normalize_telegram_chat_id(value: str) -> str:
    chat_id = value.strip()
    if not _TELEGRAM_CHAT_ID_RE.match(chat_id):
        raise InvalidChannelTarget(
            "Telegram chat ID must be a number (get it from the bot after you message it)."
        )
    return chat_id


def normalize_whatsapp_phone(value: str) -> str:
    """Strip spaces, dashes, and a leading + to bare E.164 digits (Meta's
    Cloud API wants the number with country code, no punctuation)."""
    digits = re.sub(r"[\s\-()]", "", value.strip()).lstrip("+")
    if not _E164_DIGITS_RE.match(digits):
        raise InvalidChannelTarget(
            "WhatsApp number must be in international format with country code (e.g. 919876543210)."
        )
    return digits


def telegram_is_configured() -> bool:
    return bool(settings.telegram_bot_token)


def whatsapp_is_configured() -> bool:
    return bool(settings.whatsapp_access_token and settings.whatsapp_phone_number_id)


def send_telegram(chat_id: str, text: str) -> bool:
    """POST one message to a Telegram chat. Returns whether it was sent.
    A no-op (returns False) when the bot token isn't configured or the
    account has no linked chat_id."""
    if not telegram_is_configured():
        logger.info("telegram not configured (no bot token) — skipping send")
        return False
    if not chat_id:
        return False

    url = f"https://api.telegram.org/bot{settings.telegram_bot_token}/sendMessage"
    try:
        response = httpx.post(
            url,
            json={"chat_id": chat_id, "text": text[:MAX_MESSAGE_LENGTH]},
            timeout=_TIMEOUT_SECONDS,
        )
        if response.status_code == 200:
            return True
        # 403 = the user blocked the bot / never started it; 400 = bad
        # chat_id. Both are worth a log but must not raise into the job.
        logger.warning("telegram send failed (%s): %s", response.status_code, response.text[:200])
        return False
    except httpx.HTTPError as exc:
        logger.warning("telegram send errored: %s", exc)
        return False


def send_whatsapp(phone: str, text: str) -> bool:
    """POST one WhatsApp text message via Meta's Cloud API. Returns whether
    it was sent. A no-op (returns False) when unconfigured (the default —
    this channel stays off until funded) or the account has no linked
    phone."""
    if not whatsapp_is_configured():
        logger.info("whatsapp not configured — skipping send")
        return False
    if not phone:
        return False

    url = f"{settings.whatsapp_api_base_url}/{settings.whatsapp_phone_number_id}/messages"
    try:
        response = httpx.post(
            url,
            headers={"Authorization": f"Bearer {settings.whatsapp_access_token}"},
            json={
                "messaging_product": "whatsapp",
                "to": phone,
                "type": "text",
                "text": {"body": text[:MAX_MESSAGE_LENGTH]},
            },
            timeout=_TIMEOUT_SECONDS,
        )
        if response.status_code in (200, 201):
            return True
        logger.warning("whatsapp send failed (%s): %s", response.status_code, response.text[:200])
        return False
    except httpx.HTTPError as exc:
        logger.warning("whatsapp send errored: %s", exc)
        return False
