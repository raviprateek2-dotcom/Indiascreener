"""BhavcopyClient — tested against httpx.MockTransport, no real network
call, same pattern as test_indianapi_client.py."""

from __future__ import annotations

import datetime as dt

import httpx
import pytest

from app.services.bhavcopy.client import BhavcopyClient, BhavcopyFetchError


@pytest.mark.asyncio
async def test_200_returns_raw_bytes() -> None:
    def handler(request: httpx.Request) -> httpx.Response:
        return httpx.Response(200, content=b"fake-zip-bytes")

    client = BhavcopyClient(transport=httpx.MockTransport(handler))
    try:
        result = await client.fetch_bhavcopy_zip(dt.date(2026, 7, 31))
        assert result == b"fake-zip-bytes"
    finally:
        await client.aclose()


@pytest.mark.asyncio
async def test_404_returns_none_not_an_error() -> None:
    """A 404 means 'not published yet' -- expected on a same-day fetch
    or a market holiday, not a failure (see worker.py's
    ingest_bhavcopy_ohlc_daily, which treats this as a normal outcome)."""

    def handler(request: httpx.Request) -> httpx.Response:
        return httpx.Response(404)

    client = BhavcopyClient(transport=httpx.MockTransport(handler))
    try:
        result = await client.fetch_bhavcopy_zip(dt.date(2026, 8, 3))
        assert result is None
    finally:
        await client.aclose()


@pytest.mark.asyncio
async def test_500_raises_fetch_error() -> None:
    def handler(request: httpx.Request) -> httpx.Response:
        return httpx.Response(500)

    client = BhavcopyClient(transport=httpx.MockTransport(handler))
    try:
        with pytest.raises(BhavcopyFetchError):
            await client.fetch_bhavcopy_zip(dt.date(2026, 7, 31))
    finally:
        await client.aclose()


@pytest.mark.asyncio
async def test_request_sends_browser_like_headers() -> None:
    """NSE rejects non-browser requests (confirmed via
    scripts/verify_bhavcopy.py: a plain request got 403) -- assert the
    real headers are actually sent, not just documented."""
    seen: dict[str, str] = {}

    def handler(request: httpx.Request) -> httpx.Response:
        seen["user-agent"] = request.headers.get("user-agent", "")
        seen["referer"] = request.headers.get("referer", "")
        return httpx.Response(200, content=b"ok")

    client = BhavcopyClient(transport=httpx.MockTransport(handler))
    try:
        await client.fetch_bhavcopy_zip(dt.date(2026, 7, 31))
        assert "Mozilla" in seen["user-agent"]
        assert seen["referer"] == "https://www.nseindia.com/"
    finally:
        await client.aclose()
