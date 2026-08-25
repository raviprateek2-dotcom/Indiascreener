"""
Unit tests for app.services.email service and email templates.
"""

from __future__ import annotations

from unittest.mock import MagicMock, patch

import pytest

from app.core.config import settings
from app.services import email as email_svc


def test_send_email_dev_fallback_no_key(caplog: pytest.LogCaptureFixture) -> None:
    with patch.object(settings, "resend_api_key", ""):
        with patch.object(settings, "environment", "development"):
            email_svc.send_email(
                to="dev@example.com",
                subject="Dev Subject",
                html="<p>Hello Dev</p>",
                text="Hello Dev",
            )
            assert "DEV-ONLY EMAIL FALLBACK" in caplog.text


def test_send_email_prod_missing_key_raises() -> None:
    with patch.object(settings, "resend_api_key", ""):
        with patch.object(settings, "environment", "production"):
            with pytest.raises(RuntimeError, match="RESEND_API_KEY is not set in production"):
                email_svc.send_email(
                    to="user@example.com",
                    subject="Prod Subject",
                    html="<p>Hello Prod</p>",
                    text="Hello Prod",
                )


def test_send_email_with_resend_configured() -> None:
    mock_emails = MagicMock()
    with patch.object(settings, "resend_api_key", "re_test_key_123"):
        with patch.object(settings, "email_from_address", "alerts@indiscreener.com"):
            with patch("resend.Emails.send", mock_emails):
                email_svc.send_email(
                    to="investor@example.com",
                    subject="Live Alert",
                    html="<p>Alert</p>",
                    text="Alert",
                )
                mock_emails.assert_called_once_with(
                    {
                        "from": "alerts@indiscreener.com",
                        "to": ["investor@example.com"],
                        "subject": "Live Alert",
                        "html": "<p>Alert</p>",
                        "text": "Alert",
                    }
                )


def test_send_verification_email() -> None:
    with patch("app.services.email.send_email") as mock_send:
        email_svc.send_verification_email(
            to="newuser@example.com",
            verify_url="https://indiscreener.com/verify?token=abc123xyz",
        )
        mock_send.assert_called_once()
        kwargs = mock_send.call_args.kwargs
        assert kwargs["to"] == "newuser@example.com"
        assert kwargs["subject"] == "Verify your IndiScreener account"
        assert "https://indiscreener.com/verify?token=abc123xyz" in kwargs["html"]
        assert "https://indiscreener.com/verify?token=abc123xyz" in kwargs["text"]


def test_send_password_reset_email() -> None:
    with patch("app.services.email.send_email") as mock_send:
        email_svc.send_password_reset_email(
            to="resetuser@example.com",
            reset_url="https://indiscreener.com/reset?token=pwd123",
        )
        mock_send.assert_called_once()
        kwargs = mock_send.call_args.kwargs
        assert kwargs["to"] == "resetuser@example.com"
        assert kwargs["subject"] == "Reset your IndiScreener password"
        assert "https://indiscreener.com/reset?token=pwd123" in kwargs["html"]


def test_send_alert_digest_email() -> None:
    with patch("app.services.email.send_email") as mock_send:
        email_svc.send_alert_digest_email(
            to="alerts@example.com",
            lines=["INFY crossed above 200 DMA", "TCS PE dropped below 25"],
            manage_url="https://indiscreener.com/alerts",
        )
        mock_send.assert_called_once()
        kwargs = mock_send.call_args.kwargs
        assert kwargs["to"] == "alerts@example.com"
        assert kwargs["subject"] == "2 IndiScreener alerts"
        assert "INFY crossed above 200 DMA" in kwargs["html"]
        assert "TCS PE dropped below 25" in kwargs["html"]


def test_send_daily_digest_email() -> None:
    with patch("app.services.email.send_email") as mock_send:
        email_svc.send_daily_digest_email(
            to="subscriber@example.com",
            moves=[
                {
                    "symbol": "RELIANCE",
                    "change_pct": 3.45,
                    "from_date": "2026-08-01",
                    "to_date": "2026-08-08",
                }
            ],
            news=[{"symbol": "TCS", "title": "TCS signs mega multi-year IT contract"}],
            upcoming_actions=[
                {
                    "symbol": "HDFCBANK",
                    "type": "Dividend",
                    "action_date": "2026-09-01",
                }
            ],
            screen_changes=[
                {
                    "screen_name": "High ROCE Quality",
                    "new_symbols": ["LT", "TITAN"],
                }
            ],
        )
        mock_send.assert_called_once()
        kwargs = mock_send.call_args.kwargs
        assert kwargs["to"] == "subscriber@example.com"
        assert "Your IndiScreener morning digest (4 updates)" in kwargs["subject"]
        assert "RELIANCE: +3.45%" in kwargs["html"]
        assert "TCS: TCS signs mega multi-year IT contract" in kwargs["html"]
        assert "HDFCBANK: Dividend on 2026-09-01" in kwargs["html"]
        assert '"High ROCE Quality": LT, TITAN' in kwargs["html"]
