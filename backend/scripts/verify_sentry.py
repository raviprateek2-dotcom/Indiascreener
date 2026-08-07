"""
Confirms a real Sentry project actually receives an event -- the one
thing about Prompt 9's error-monitoring slice that app/core/monitoring.py's
own unit tests can't prove, since those deliberately mock sentry_sdk.init
to stay offline (see tests/test_monitoring.py's docstring).

Needs a real SENTRY_DSN in the environment (create a free project at
sentry.io first, or point at a self-hosted instance -- either works,
this script doesn't care which). Sends one real, clearly-labeled test
event, then blocks briefly to flush it before the process exits, since
sentry_sdk batches/sends asynchronously in the background otherwise and
a short-lived script can exit before the event actually leaves.

Run: docker compose exec backend python scripts/verify_sentry.py
Then check the Sentry project's Issues tab for an event titled
"IndiScreener: verify_sentry.py test event" and paste back what you see.
"""

from __future__ import annotations

import sys

import sentry_sdk

from app.core.config import settings
from app.core.monitoring import init_sentry

if not settings.sentry_dsn:
    print(
        "SENTRY_DSN is not set -- nothing to verify. Add it to .env "
        "first (see .env.example's Prompt 9 section).",
        file=sys.stderr,
    )
    sys.exit(1)

init_sentry()

try:
    raise RuntimeError("IndiScreener: verify_sentry.py test event")
except RuntimeError:
    event_id = sentry_sdk.capture_exception()

# sentry_sdk sends in a background thread; flush() blocks until the
# queue drains (or the timeout hits) so this short-lived script doesn't
# exit before the event actually leaves.
sentry_sdk.flush(timeout=5)

print(f"Sent event_id={event_id}")
print(
    "Check the Sentry project's Issues tab for "
    "'IndiScreener: verify_sentry.py test event'."
)
