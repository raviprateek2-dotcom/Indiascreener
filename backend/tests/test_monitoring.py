"""
app/core/monitoring.py -- gated on whether SENTRY_DSN is set at all, not
on whether it's a real, working one. These tests never touch the
network: sentry_sdk.init is monkeypatched to a stand-in, the same way
this project's other tests never call the real IndianAPI or Resend.
Actually confirming a real Sentry project receives an event is
scripts/verify_sentry.py's job, run against a real DSN, not this file's.
"""

from app.core import monitoring
from app.core.config import settings


def test_does_nothing_when_dsn_unset_and_not_production(monkeypatch, caplog):
    monkeypatch.setattr(settings, "sentry_dsn", None)
    monkeypatch.setattr(settings, "environment", "development")
    called = []
    monkeypatch.setattr(monitoring.sentry_sdk, "init", lambda **kw: called.append(kw))

    monitoring.init_sentry()

    assert called == []
    assert "SENTRY_DSN" not in caplog.text


def test_warns_but_does_not_raise_when_dsn_unset_in_production(monkeypatch):
    # Unlike email.py's send_email, a missing SENTRY_DSN must not block
    # startup in production -- see monitoring.py's module docstring for
    # why observability gaps and broken features are treated differently
    # here.
    monkeypatch.setattr(settings, "sentry_dsn", None)
    monkeypatch.setattr(settings, "environment", "production")
    called = []
    monkeypatch.setattr(monitoring.sentry_sdk, "init", lambda **kw: called.append(kw))

    # Patch the module-level logger directly — more reliable than caplog
    # propagation, which depends on the named logger having propagate=True
    # and no intercepting handler set by logging config.
    warnings_emitted: list[str] = []
    monkeypatch.setattr(
        monitoring.logger,
        "warning",
        lambda msg, *args, **kw: warnings_emitted.append(msg % args if args else msg),
    )

    monitoring.init_sentry()

    assert called == []
    assert any("SENTRY_DSN is not set in production" in w for w in warnings_emitted)


def test_initializes_sentry_with_settings_when_dsn_present(monkeypatch):
    monkeypatch.setattr(settings, "sentry_dsn", "https://example@o0.ingest.sentry.io/1")
    monkeypatch.setattr(settings, "environment", "production")
    monkeypatch.setattr(settings, "sentry_traces_sample_rate", 0.1)
    called: dict = {}
    monkeypatch.setattr(monitoring.sentry_sdk, "init", lambda **kw: called.update(kw))

    monitoring.init_sentry()

    assert called["dsn"] == "https://example@o0.ingest.sentry.io/1"
    assert called["environment"] == "production"
    assert called["traces_sample_rate"] == 0.1
    # DPDP-conscious default -- see monitoring.py's inline comment.
    assert called["send_default_pii"] is False
