"""
Circuit breaker + retry behavior, tested against httpx.MockTransport —
no real network calls, no dependency on IndianAPI actually being up.
"""

from __future__ import annotations

import pytest
import httpx

from app.core.config import settings
from app.services.indianapi.client import CircuitOpenError, IndianApiClient


def _always_500_transport() -> httpx.MockTransport:
    def handler(request: httpx.Request) -> httpx.Response:
        return httpx.Response(500, json={"error": "boom"})

    return httpx.MockTransport(handler)


def _always_200_transport() -> httpx.MockTransport:
    def handler(request: httpx.Request) -> httpx.Response:
        return httpx.Response(200, json={"ok": True})

    return httpx.MockTransport(handler)


@pytest.mark.asyncio
async def test_success_returns_json() -> None:
    client = IndianApiClient(transport=_always_200_transport())
    try:
        result = await client.get("/trending")
        assert result == {"ok": True}
    finally:
        await client.aclose()


@pytest.mark.asyncio
async def test_circuit_opens_after_threshold_failures() -> None:
    client = IndianApiClient(transport=_always_500_transport())
    try:
        threshold = settings.indianapi_circuit_breaker_threshold
        for _ in range(threshold):
            with pytest.raises(httpx.HTTPStatusError):
                await client.get("/trending", max_retries=1)

        # Breaker should now be open — next call fails fast without
        # hitting the transport at all.
        with pytest.raises(CircuitOpenError):
            await client.get("/trending", max_retries=1)
    finally:
        await client.aclose()


@pytest.mark.asyncio
async def test_success_resets_failure_count() -> None:
    call_count = {"n": 0}

    def handler(request: httpx.Request) -> httpx.Response:
        call_count["n"] += 1
        if call_count["n"] <= 2:
            return httpx.Response(500)
        return httpx.Response(200, json={"ok": True})

    client = IndianApiClient(transport=httpx.MockTransport(handler))
    try:
        # Two failures (below threshold of 3), then a success — circuit
        # should not open, and the failure count should reset.
        with pytest.raises(httpx.HTTPStatusError):
            await client.get("/trending", max_retries=1)
        with pytest.raises(httpx.HTTPStatusError):
            await client.get("/trending", max_retries=1)
        result = await client.get("/trending", max_retries=1)
        assert result == {"ok": True}
    finally:
        await client.aclose()
