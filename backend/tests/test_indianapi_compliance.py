"""
CLAUDE.md rule 5: IndianAPI is only ever called from background jobs,
never a live user request path. Enforced as tests rather than trusted as
convention.
"""

from __future__ import annotations

import re
from pathlib import Path

APP_DIR = Path(__file__).resolve().parent.parent / "app"
ROUTERS_DIR = APP_DIR / "api" / "routers"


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
