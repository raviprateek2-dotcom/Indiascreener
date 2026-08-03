"""Job locking against concurrent runs — uses the real Redis instance,
same as the rate-limiter tests (conftest.py's autouse fixture flushes it
before every test, so these don't interfere with each other)."""

from __future__ import annotations

import pytest

from app.services.indianapi.locking import JobAlreadyRunningError, job_lock


def test_lock_prevents_concurrent_acquisition() -> None:
    with job_lock("test_job", ttl_seconds=30):
        with pytest.raises(JobAlreadyRunningError):
            with job_lock("test_job", ttl_seconds=30):
                pass  # pragma: no cover — should never get here


def test_lock_released_after_context_exits() -> None:
    with job_lock("test_job_2", ttl_seconds=30):
        pass
    # Lock released — acquiring again should succeed without raising.
    with job_lock("test_job_2", ttl_seconds=30):
        pass


def test_different_job_types_dont_block_each_other() -> None:
    with job_lock("job_a", ttl_seconds=30):
        with job_lock("job_b", ttl_seconds=30):
            pass
