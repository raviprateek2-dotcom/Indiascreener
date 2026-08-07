"""
Redis-based job locking — prevents two runs of the same job type
overlapping (e.g. a slow run still in progress when the next cron tick
fires), per BUILD_PLAN.md Prompt 3 Step 3: "job locking against
concurrent runs."

A plain `SET key value NX EX ttl` — the lock is held for at most `ttl`
seconds even if the process crashes without releasing it (a stuck lock
that never expires would be worse than the overlap it's meant to
prevent). `ttl` should be set comfortably longer than the job is ever
expected to take.

Release uses an atomic Lua compare-and-delete script (EVAL, single
Redis command) rather than GET-then-DELETE — the non-atomic two-step
had a narrow race window where the TTL could expire between the GET and
DELETE, another process could acquire a fresh lock, and the DELETE
would remove the *new* lock. Identified in the Prompt 13 audit
(docs/AUDIT_PROMPT13.md, finding 6).
"""

from __future__ import annotations

import uuid
from collections.abc import Iterator
from contextlib import contextmanager

import redis

from app.core.config import settings

_LOCK_PREFIX = "job_lock:"

# Atomic compare-and-delete: only deletes the key if its current value
# matches the caller's token. Runs as a single Redis command (EVAL),
# so no other client can interleave between the comparison and the
# deletion. Returns 1 if deleted, 0 otherwise.
_RELEASE_SCRIPT = """
if redis.call("GET", KEYS[1]) == ARGV[1] then
    return redis.call("DEL", KEYS[1])
else
    return 0
end
"""


class JobAlreadyRunningError(Exception):
    pass


@contextmanager
def job_lock(job_type: str, ttl_seconds: int) -> Iterator[None]:
    """Raises JobAlreadyRunningError immediately if another run of this
    job_type already holds the lock, instead of blocking and queueing —
    a scheduled job that's still running when the next tick fires should
    skip that tick, not pile up."""
    client = redis.from_url(settings.redis_url)
    key = f"{_LOCK_PREFIX}{job_type}"
    token = str(uuid.uuid4())

    acquired = client.set(key, token, nx=True, ex=ttl_seconds)
    if not acquired:
        raise JobAlreadyRunningError(f"{job_type} is already running (lock held)")

    try:
        yield
    finally:
        # Atomic release: only deletes if we still own it (token match).
        # If the TTL already expired and someone else acquired a fresh
        # lock, the Lua script's GET returns their token, the comparison
        # fails, and DEL never runs — their lock stays intact.
        client.eval(_RELEASE_SCRIPT, 1, key, token)  # type: ignore[union-attr]
