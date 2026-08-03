"""
Thin async HTTP client for IndianAPI.

Two hard rules enforced in code, not just by convention:

1. CLAUDE.md rule 1 — `/stock_forecasts` and `/stock_target_price` can
   never be called through this client, full stop. Enforced by an
   explicit check on every request (`FORBIDDEN_ENDPOINTS`), not just by
   omission from the endpoints this codebase happens to call.
2. CLAUDE.md rule 5 — IndianAPI is only ever called from background
   jobs, never a live user request path. This client can't enforce that
   itself (it doesn't know its caller), so it's backed by
   tests/test_indianapi_never_called_live.py, which greps
   app/api/routers/ for any reference to this module and fails the
   build if one appears.

Circuit breaker: after `indianapi_circuit_breaker_threshold` consecutive
failures, the breaker opens for `indianapi_circuit_breaker_cooldown_seconds`
and every call fails fast (CircuitOpenError) without hitting the network —
so a real IndianAPI outage doesn't burn through retries call after call
across every job in a run. Retry: exponential backoff with jitter, on
connection errors/timeouts/5xx only — 4xx responses (bad params, auth
failure) are not retried since retrying won't fix them, but they still
count toward the breaker (repeated 401s means something is genuinely
wrong, e.g. a revoked key).
"""

from __future__ import annotations

import asyncio
import logging
import random
import time
from dataclasses import dataclass

import httpx

from app.core.config import settings

logger = logging.getLogger("indianapi")

# Never call these — literal analyst estimates and price targets,
# forbidden by CLAUDE.md rule 1. Checked on every request as
# defense-in-depth, not just relied on by omission.
FORBIDDEN_ENDPOINTS = frozenset({"/stock_forecasts", "/stock_target_price"})


class ForbiddenEndpointError(Exception):
    """Raised if code ever tries to call a forbidden IndianAPI endpoint."""


class CircuitOpenError(Exception):
    """Raised when the circuit breaker is open and a call is refused."""


@dataclass
class _CircuitState:
    consecutive_failures: int = 0
    opened_at: float | None = None


class IndianApiClient:
    def __init__(self, transport: httpx.AsyncBaseTransport | None = None) -> None:
        # `transport` is test-only — lets tests inject httpx.MockTransport
        # instead of hitting the real network, without changing any
        # calling code's behavior.
        self._client = httpx.AsyncClient(
            base_url=settings.indianapi_base_url,
            headers={"X-Api-Key": settings.indianapi_key},
            timeout=20.0,
            transport=transport,
        )
        self._circuit = _CircuitState()

    async def aclose(self) -> None:
        await self._client.aclose()

    async def __aenter__(self) -> IndianApiClient:
        return self

    async def __aexit__(self, *exc_info: object) -> None:
        await self.aclose()

    def _circuit_is_open(self) -> bool:
        if self._circuit.opened_at is None:
            return False
        elapsed = time.monotonic() - self._circuit.opened_at
        if elapsed >= settings.indianapi_circuit_breaker_cooldown_seconds:
            # Cooldown elapsed — allow one probe request through. If it
            # fails too, _record_failure re-opens the circuit immediately.
            self._circuit.opened_at = None
            return False
        return True

    def _record_success(self) -> None:
        self._circuit.consecutive_failures = 0
        self._circuit.opened_at = None

    def _record_failure(self) -> None:
        self._circuit.consecutive_failures += 1
        if self._circuit.consecutive_failures >= settings.indianapi_circuit_breaker_threshold:
            self._circuit.opened_at = time.monotonic()
            logger.warning(
                "IndianAPI circuit breaker opened after %d consecutive failures",
                self._circuit.consecutive_failures,
            )

    async def get(self, path: str, params: dict | None = None, max_retries: int = 3) -> dict | list:
        if path in FORBIDDEN_ENDPOINTS:
            raise ForbiddenEndpointError(
                f"{path} is forbidden by CLAUDE.md rule 1 and must never be called"
            )

        if self._circuit_is_open():
            raise CircuitOpenError(f"IndianAPI circuit breaker is open — refusing {path}")

        last_exc: Exception | None = None
        for attempt in range(max_retries):
            try:
                resp = await self._client.get(path, params=params)
            except httpx.TransportError as exc:
                last_exc = exc
                if attempt < max_retries - 1:
                    await asyncio.sleep((2**attempt) + random.uniform(0, 1))
                continue

            if resp.status_code >= 500:
                last_exc = httpx.HTTPStatusError(
                    f"{resp.status_code} from {path}", request=resp.request, response=resp
                )
                if attempt < max_retries - 1:
                    await asyncio.sleep((2**attempt) + random.uniform(0, 1))
                continue

            if resp.status_code >= 400:
                # Client error — retrying won't help, fail immediately but
                # still count it toward the circuit breaker below.
                last_exc = httpx.HTTPStatusError(
                    f"{resp.status_code} from {path}", request=resp.request, response=resp
                )
                break

            self._record_success()
            return resp.json()

        self._record_failure()
        assert last_exc is not None
        raise last_exc
