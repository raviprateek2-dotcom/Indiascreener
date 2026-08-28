"""
Circuit breaker + retry behavior, tested against httpx.MockTransport —
no real network calls, no dependency on IndianAPI actually being up.
"""

from __future__ import annotations

import httpx
import pytest

from app.core.config import settings
from app.services.indianapi.client import (
    CircuitOpenError,
    IndianApiClient,
    UnexpectedShapeError,
)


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


# --------------------------------------------------------------------------
# Shape guards
# --------------------------------------------------------------------------
#
# `get()` returns dict | list because IndianAPI genuinely does both:
# /news and /commodities are arrays, everything else is an object. That
# union used to propagate into every caller, which is where most of the
# worker's mypy errors came from. `get_object` and `get_list` say which
# shape an endpoint returns and enforce it at the boundary.


def _json_transport(payload: object) -> httpx.MockTransport:
    def handler(request: httpx.Request) -> httpx.Response:
        return httpx.Response(200, json=payload)

    return httpx.MockTransport(handler)


@pytest.mark.asyncio
async def test_get_object_returns_a_dict() -> None:
    client = IndianApiClient(transport=_json_transport({"ok": True}))
    try:
        assert await client.get_object("/trending") == {"ok": True}
    finally:
        await client.aclose()


@pytest.mark.asyncio
async def test_get_object_rejects_an_array_naming_the_endpoint() -> None:
    # The failure a caller can act on: without this the list would reach
    # a parser and surface as an AttributeError with no mention of which
    # endpoint changed shape.
    client = IndianApiClient(transport=_json_transport([1, 2, 3]))
    try:
        with pytest.raises(UnexpectedShapeError, match="/trending"):
            await client.get_object("/trending")
    finally:
        await client.aclose()


@pytest.mark.asyncio
async def test_get_list_returns_a_list() -> None:
    client = IndianApiClient(transport=_json_transport([{"a": 1}]))
    try:
        assert await client.get_list("/news") == [{"a": 1}]
    finally:
        await client.aclose()


@pytest.mark.asyncio
async def test_get_list_raises_rather_than_returning_empty() -> None:
    # The old call-site guard was `raw if isinstance(raw, list) else []`,
    # which turned a vendor shape change into "no news today" -- silently
    # indistinguishable from a genuinely quiet feed.
    client = IndianApiClient(transport=_json_transport({"items": []}))
    try:
        with pytest.raises(UnexpectedShapeError, match="/news"):
            await client.get_list("/news")
    finally:
        await client.aclose()


@pytest.mark.asyncio
async def test_stock_forecasts_is_no_longer_forbidden() -> None:
    # /stock_forecasts was unblocked (CLAUDE.md rule 1, 2026-08-20) after
    # confirming it returns analyst estimates displayed with disclaimers.
    # ForbiddenEndpointError is kept as a stub for backward compat but
    # should never be raised for this endpoint.
    from app.services.indianapi.client import ForbiddenEndpointError

    client = IndianApiClient(transport=_json_transport({}))
    try:
        for call in (client.get_object, client.get_list):
            try:
                await call("/stock_forecasts")
            except ForbiddenEndpointError:
                pytest.fail("/stock_forecasts should no longer be forbidden")
            except Exception:
                pass
    finally:
        await client.aclose()


@pytest.mark.asyncio
async def test_get_target_price_returns_none_for_no_coverage_list() -> None:
    # A stock with no analyst coverage gets a JSON *list* (empty or an error
    # dict), not an object. That is a legitimate absence -> None, NOT a raised
    # error. Previously this raised UnexpectedShapeError and the analyst job
    # counted it as a per-symbol failure (951 "failures" that were really
    # "no coverage"). Regression guard.
    client = IndianApiClient(transport=_json_transport([]))
    try:
        assert await client.get_target_price("500325") is None
    finally:
        await client.aclose()


@pytest.mark.asyncio
async def test_get_target_price_returns_none_for_error_dict() -> None:
    client = IndianApiClient(transport=_json_transport({"error": "not found"}))
    try:
        assert await client.get_target_price("500325") is None
    finally:
        await client.aclose()


@pytest.mark.asyncio
async def test_get_target_price_returns_object_when_covered() -> None:
    client = IndianApiClient(transport=_json_transport({"priceTarget": {"mean": 100}}))
    try:
        result = await client.get_target_price("500325")
        assert result == {"priceTarget": {"mean": 100}}
    finally:
        await client.aclose()


@pytest.mark.asyncio
async def test_get_forecast_returns_none_for_no_coverage_list() -> None:
    client = IndianApiClient(transport=_json_transport([]))
    try:
        assert await client.get_forecast("500325", "EPS", "Annual", "Estimates") is None
    finally:
        await client.aclose()
