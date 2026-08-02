"""
Rate limiting for auth endpoints specifically (login/signup/password-reset)
per docs/BUILD_PLAN.md Prompt 2 — backed by Redis so limits hold across
multiple backend processes/containers, not just in-memory per-worker.
"""

from __future__ import annotations

from slowapi import Limiter
from slowapi.util import get_remote_address

from app.core.config import settings

limiter = Limiter(key_func=get_remote_address, storage_uri=settings.redis_url)
