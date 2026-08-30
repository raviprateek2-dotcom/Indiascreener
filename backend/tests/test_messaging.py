"""
Messaging alert channels (Telegram + WhatsApp) — Prompt 20 remainder.

Pure unit tests: settings are monkeypatched to toggle the configured/
unconfigured gate, and httpx.post is stubbed so no real network I/O
happens. Covers the gating no-op, success, HTTP-failure, and the
target-normalisation validators.
"""

from __future__ import annotations

import httpx
import pytest

from app.services import messaging


class _FakeResponse:
    def __init__(self, status_code: int, text: str = "") -> None:
        self.status_code = status_code
        self.text = text


# --- Telegram --------------------------------------------------------------


def test_send_telegram_noop_when_unconfigured(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(messaging.settings, "telegram_bot_token", None)
    called = False

    def _fail(*a, **k):
        nonlocal called
        called = True
        raise AssertionError("must not POST when unconfigured")

    monkeypatch.setattr(messaging.httpx, "post", _fail)
    assert messaging.send_telegram("123", "hi") is False
    assert called is False


def test_send_telegram_success(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(messaging.settings, "telegram_bot_token", "BOTTOKEN")
    captured: dict = {}

    def _post(url, json, timeout):  # noqa: A002 - mirrors httpx.post signature
        captured["url"] = url
        captured["json"] = json
        return _FakeResponse(200)

    monkeypatch.setattr(messaging.httpx, "post", _post)
    assert messaging.send_telegram("999", "alert body") is True
    assert "BOTTOKEN" in captured["url"]
    assert captured["json"] == {"chat_id": "999", "text": "alert body"}


def test_send_telegram_failure_status_returns_false(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(messaging.settings, "telegram_bot_token", "BOTTOKEN")
    monkeypatch.setattr(messaging.httpx, "post", lambda *a, **k: _FakeResponse(403, "blocked"))
    assert messaging.send_telegram("999", "x") is False


def test_send_telegram_network_error_returns_false(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(messaging.settings, "telegram_bot_token", "BOTTOKEN")

    def _raise(*a, **k):
        raise httpx.ConnectError("down")

    monkeypatch.setattr(messaging.httpx, "post", _raise)
    assert messaging.send_telegram("999", "x") is False


# --- WhatsApp --------------------------------------------------------------


def test_send_whatsapp_noop_when_unconfigured(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(messaging.settings, "whatsapp_access_token", None)
    monkeypatch.setattr(messaging.settings, "whatsapp_phone_number_id", None)
    monkeypatch.setattr(
        messaging.httpx, "post", lambda *a, **k: (_ for _ in ()).throw(AssertionError())
    )
    assert messaging.send_whatsapp("919876543210", "hi") is False


def test_send_whatsapp_success_sends_bearer_auth(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(messaging.settings, "whatsapp_access_token", "TOKEN")
    monkeypatch.setattr(messaging.settings, "whatsapp_phone_number_id", "PID")
    captured: dict = {}

    def _post(url, headers, json, timeout):
        captured["url"] = url
        captured["headers"] = headers
        captured["json"] = json
        return _FakeResponse(200)

    monkeypatch.setattr(messaging.httpx, "post", _post)
    assert messaging.send_whatsapp("919876543210", "alert body") is True
    assert captured["headers"]["Authorization"] == "Bearer TOKEN"
    assert captured["json"]["to"] == "919876543210"
    assert captured["json"]["text"]["body"] == "alert body"
    assert "PID" in captured["url"]


# --- validators ------------------------------------------------------------


def test_normalize_telegram_chat_id() -> None:
    assert messaging.normalize_telegram_chat_id("  12345 ") == "12345"
    assert messaging.normalize_telegram_chat_id("-100200") == "-100200"  # group chat
    with pytest.raises(messaging.InvalidChannelTarget):
        messaging.normalize_telegram_chat_id("notanumber")


def test_normalize_whatsapp_phone_strips_punctuation() -> None:
    assert messaging.normalize_whatsapp_phone("+91 98765-43210") == "919876543210"
    assert messaging.normalize_whatsapp_phone("(91) 9876543210") == "919876543210"
    with pytest.raises(messaging.InvalidChannelTarget):
        messaging.normalize_whatsapp_phone("12")  # too short
    with pytest.raises(messaging.InvalidChannelTarget):
        messaging.normalize_whatsapp_phone("abc")
