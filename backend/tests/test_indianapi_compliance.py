"""
CLAUDE.md rules 1 and 5, enforced as tests rather than trusted as
convention — per BUILD_PLAN.md Prompt 3 Step 2: "Add a test per filtered
endpoint asserting the internal model has no path to any excluded field,
and a test asserting the two forbidden endpoints are never called
anywhere in the codebase."
"""

from __future__ import annotations

import re
from pathlib import Path

APP_DIR = Path(__file__).resolve().parent.parent / "app"
ROUTERS_DIR = APP_DIR / "api" / "routers"

FORBIDDEN_ENDPOINTS = ["/stock_forecasts", "/stock_target_price"]


def _all_python_source() -> str:
    text = ""
    for path in APP_DIR.rglob("*.py"):
        text += path.read_text(encoding="utf-8") + "\n"
    return text


def test_forbidden_endpoints_never_referenced_in_codebase() -> None:
    source = _all_python_source()
    for endpoint in FORBIDDEN_ENDPOINTS:
        # The client module's own FORBIDDEN_ENDPOINTS constant is the one
        # legitimate place these strings appear — everywhere else would
        # mean something is calling them.
        occurrences = [
            path
            for path in APP_DIR.rglob("*.py")
            if endpoint in path.read_text(encoding="utf-8")
        ]
        unexpected = [p for p in occurrences if p.name != "client.py"]
        assert not unexpected, (
            f"{endpoint} referenced outside app/services/indianapi/client.py "
            f"(CLAUDE.md rule 1) in: {unexpected}"
        )


def test_routers_never_import_indianapi_client() -> None:
    """CLAUDE.md rule 5: IndianAPI is only ever called from background
    jobs, never a live user request path. If a router ever imports the
    client, that's a rule violation, not a style nit."""
    if not ROUTERS_DIR.exists():
        return
    pattern = re.compile(r"(from|import)\s+app\.services\.indianapi")
    for path in ROUTERS_DIR.rglob("*.py"):
        text = path.read_text(encoding="utf-8")
        assert not pattern.search(text), (
            f"{path} imports app.services.indianapi — routers must never call "
            "IndianAPI directly (CLAUDE.md rule 5); route through a background job instead"
        )


def test_routers_never_import_bhavcopy_client() -> None:
    """Same rule-5 spirit extended to the one other external data source
    CLAUDE.md permits (amended 2026-08-03, Bhavcopy for OHLC only) --
    fetching a day's Bhavcopy is a real network call same as IndianAPI,
    so it belongs in the worker, never a live request path."""
    if not ROUTERS_DIR.exists():
        return
    pattern = re.compile(r"(from|import)\s+app\.services\.bhavcopy")
    for path in ROUTERS_DIR.rglob("*.py"):
        text = path.read_text(encoding="utf-8")
        assert not pattern.search(text), (
            f"{path} imports app.services.bhavcopy — routers must never fetch Bhavcopy "
            "directly; route through the worker instead"
        )


def test_client_hard_refuses_forbidden_endpoints() -> None:
    """Defense-in-depth: even if something did try to call one of these,
    the client itself refuses before making a request."""
    import asyncio

    from app.services.indianapi.client import ForbiddenEndpointError, IndianApiClient

    async def _attempt() -> None:
        client = IndianApiClient()
        try:
            for endpoint in FORBIDDEN_ENDPOINTS:
                try:
                    await client.get(endpoint)
                    raise AssertionError(f"{endpoint} did not raise ForbiddenEndpointError")
                except ForbiddenEndpointError:
                    pass
        finally:
            await client.aclose()

    asyncio.run(_attempt())
