"""
Thin async HTTP client for NSE's daily Bhavcopy zip -- the one narrow
exception to "IndianAPI only" (CLAUDE.md, amended 2026-08-03), used
exclusively to source OHLC (open/high/low), never close/volume.

URL pattern and real column layout verified for real via
scripts/verify_bhavcopy.py and verify_bhavcopy_followup.py against the
live nsearchives.nseindia.com endpoint before this client was written —
NSE has changed its Bhavcopy URL/format before (the old
archives.nseindia.com per-day path 404s now; this is the newer "UDiFF"
bulk format), so this isn't guessed at.

Same architectural rule as IndianAPI (CLAUDE.md rule 5's spirit, even
though the rule's letter only names IndianAPI): this client is only
ever called from the worker, never a live user request path — see
tests/test_indianapi_compliance.py's extended check.

Same as scripts/verify_bhavcopy.py found: NSE rejects requests that
don't look like a real browser (a plain User-Agent-less request gets
403), so this sends a browser UA and Referer.
"""

from __future__ import annotations

import datetime as dt
import logging

import httpx

logger = logging.getLogger("bhavcopy")

_BASE_URL = "https://nsearchives.nseindia.com"
_USER_AGENT = (
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
    "(KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36"
)


class BhavcopyFetchError(Exception):
    """Raised on a genuine fetch failure (not a 404 -- see fetch_bhavcopy_zip)."""


def _url_for(date: dt.date) -> str:
    return f"{_BASE_URL}/content/cm/BhavCopy_NSE_CM_0_0_0_{date.strftime('%Y%m%d')}_F_0000.csv.zip"


class BhavcopyClient:
    def __init__(self, transport: httpx.AsyncBaseTransport | None = None) -> None:
        # `transport` is test-only, same pattern as IndianApiClient.
        self._client = httpx.AsyncClient(
            headers={"User-Agent": _USER_AGENT, "Referer": "https://www.nseindia.com/"},
            timeout=30.0,
            transport=transport,
        )

    async def aclose(self) -> None:
        await self._client.aclose()

    async def __aenter__(self) -> BhavcopyClient:
        return self

    async def __aexit__(self, *exc_info: object) -> None:
        await self.aclose()

    async def fetch_bhavcopy_zip(self, date: dt.date) -> bytes | None:
        """Returns the raw zip bytes, or None if NSE returns 404 for this
        date (not yet published, a market holiday, or too far in the
        future -- all expected, not an error). Raises BhavcopyFetchError
        on anything else (real network/server failure)."""
        url = _url_for(date)
        try:
            resp = await self._client.get(url)
        except httpx.TransportError as exc:
            raise BhavcopyFetchError(f"network error fetching {url}: {exc}") from exc

        if resp.status_code == 404:
            return None
        if resp.status_code != 200:
            raise BhavcopyFetchError(f"unexpected status {resp.status_code} fetching {url}")
        return resp.content
