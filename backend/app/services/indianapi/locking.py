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
"""

from __future__ import annotations

import uuid
from collections.abc import Iterator
from contextlib import contextmanager

import redis

from app.core.config import settings

_LOCK_PREFIX = "job_lock:"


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
        # Only release if we still own it (token match) — if the TTL
        # already expired and someone else acquired it, don't delete
        # their lock out from under them.
        held_token = client.get(key)
        if held_token is not None and held_token.decode() == token:
            client.delete(key)
