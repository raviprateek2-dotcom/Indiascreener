"""
Error monitoring via Sentry — Prompt 9 (Production Deployment), split out
from the rest of that prompt (hosting/domain/CDN) because this piece is
the only part buildable and independently verifiable without a real
server: it's pure application code, testable by triggering a real error
and confirming it's captured.

Same shape as app/services/email.py's dev fallback: opt-in via an env
var, loud (not silent) when unset, but — unlike email — does not refuse
to start in production. A missing RESEND_API_KEY breaks a real feature
(the email never sends); a missing SENTRY_DSN only means you're flying
blind on errors, which is degraded observability, not a broken feature.
Blocking production startup over it would hold the whole deploy hostage
to a Sentry project existing yet, which is exactly the ordering problem
Prompt 9 is meant to avoid.
"""

from __future__ import annotations

import logging

import sentry_sdk

from app.core.config import settings

logger = logging.getLogger("app.monitoring")


def init_sentry() -> None:
    if not settings.sentry_dsn:
        if settings.is_production:
            logger.warning(
                "SENTRY_DSN is not set in production -- errors will only be "
                "visible in container logs, not reported anywhere. Set it "
                "once a Sentry project exists (see README's Prompt 9 section)."
            )
        return

    sentry_sdk.init(
        dsn=settings.sentry_dsn,
        environment=settings.environment,
        traces_sample_rate=settings.sentry_traces_sample_rate,
        # DPDP-conscious default: this app already excludes password
        # hashes from account export (app/services/export.py) and strips
        # scripts from user content (app/services/sanitize.py) on the
        # same "don't hand out more than necessary" reasoning. Sentry's
        # send_default_pii would attach request headers/cookies/IP to
        # every event by default -- off here, matching that posture,
        # rather than an oversight to fix later.
        send_default_pii=False,
    )
    logger.info("Sentry initialized for environment=%s", settings.environment)
