"""
Unit tests for app.services.razorpay client and crypto helpers.
"""

from __future__ import annotations

import hashlib
import hmac
from unittest.mock import MagicMock, patch

import pytest

from app.core.config import settings
from app.services import razorpay as razorpay_svc
from app.services.razorpay import PaymentKillSwitchError


class MockAccount:
    def __init__(
        self,
        email: str = "test@example.com",
        razorpay_customer_id: str | None = "cust_123",
    ):
        self.email = email
        self.razorpay_customer_id = razorpay_customer_id


def test_verify_webhook_signature_success() -> None:
    body = b'{"event": "subscription.activated"}'
    secret = "test_webhook_secret_key"
    signature = hmac.new(secret.encode(), body, hashlib.sha256).hexdigest()

    with patch.object(settings, "razorpay_webhook_secret", secret):
        assert razorpay_svc.verify_webhook_signature(body, signature) is True
        assert razorpay_svc.verify_webhook_signature(body, "invalid_sig") is False


def test_verify_webhook_signature_missing_secret() -> None:
    body = b'{"event": "subscription.activated"}'
    with patch.object(settings, "razorpay_webhook_secret", ""):
        assert razorpay_svc.verify_webhook_signature(body, "any_sig") is False


def test_check_kill_switch_active() -> None:
    mock_redis = MagicMock()
    mock_redis.get.return_value = b"1"

    with patch("redis.from_url", return_value=mock_redis):
        with pytest.raises(PaymentKillSwitchError, match="temporarily disabled"):
            razorpay_svc._check_kill_switch()


def test_check_kill_switch_inactive() -> None:
    mock_redis = MagicMock()
    mock_redis.get.return_value = None

    with patch("redis.from_url", return_value=mock_redis):
        razorpay_svc._check_kill_switch()  # Should not raise


def test_create_subscription_unconfigured() -> None:
    mock_redis = MagicMock()
    mock_redis.get.return_value = None

    with patch("redis.from_url", return_value=mock_redis):
        with patch.object(razorpay_svc, "_get_client", return_value=None):
            assert razorpay_svc.create_subscription(MockAccount()) is None


def test_create_subscription_missing_plan_id() -> None:
    mock_redis = MagicMock()
    mock_redis.get.return_value = None
    mock_client = MagicMock()

    with patch("redis.from_url", return_value=mock_redis):
        with patch.object(razorpay_svc, "_get_client", return_value=mock_client):
            with patch.object(settings, "razorpay_plan_id", ""):
                assert razorpay_svc.create_subscription(MockAccount()) is None


def test_create_subscription_success() -> None:
    mock_redis = MagicMock()
    mock_redis.get.return_value = None
    mock_client = MagicMock()
    mock_client.subscription.create.return_value = {"id": "sub_12345"}

    account = MockAccount(email="pro@example.com", razorpay_customer_id="cust_999")

    with patch("redis.from_url", return_value=mock_redis):
        with patch.object(razorpay_svc, "_get_client", return_value=mock_client):
            with patch.object(settings, "razorpay_plan_id", "plan_xyz"):
                with patch.object(settings, "razorpay_key_id", "rzp_test_key"):
                    res = razorpay_svc.create_subscription(account)
                    assert res is not None
                    assert res["subscription_id"] == "sub_12345"
                    assert res["razorpay_key_id"] == "rzp_test_key"
                    mock_client.subscription.create.assert_called_once_with(
                        {
                            "plan_id": "plan_xyz",
                            "total_count": 120,
                            "quantity": 1,
                            "customer_id": "cust_999",
                            # `cycle` is carried in notes so the webhook handler
                            # knows which billing cycle activated (multi-cycle
                            # billing); default cycle is monthly.
                            "notes": {"email": "pro@example.com", "cycle": "monthly"},
                        }
                    )


def test_cancel_subscription() -> None:
    mock_client = MagicMock()
    mock_client.subscription.cancel.return_value = {"status": "cancelled"}

    with patch.object(razorpay_svc, "_get_client", return_value=mock_client):
        res = razorpay_svc.cancel_subscription("sub_test_123")
        assert res == {"status": "cancelled"}
        mock_client.subscription.cancel.assert_called_once_with(
            "sub_test_123", {"cancel_at_cycle_end": 1}
        )

    with patch.object(razorpay_svc, "_get_client", return_value=None):
        assert razorpay_svc.cancel_subscription("sub_test_123") is None
