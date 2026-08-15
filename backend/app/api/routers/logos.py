"""Serves locally cached company logos — downloaded by the
cache_company_logos worker task, stored at /app/data/logos/{SYMBOL}.png.

This avoids loading any external CDN in the user's browser; the
frontend's CompanyLogo component points here, falling back to a
colored-initial avatar if this returns 404.
"""

from __future__ import annotations

import pathlib
import re

from fastapi import APIRouter, Response
from fastapi.responses import FileResponse

router = APIRouter(prefix="/logos", tags=["logos"])

LOGO_DIR = pathlib.Path("/app/data/logos")

_SYMBOL_RE = re.compile(r"^[A-Z0-9&_-]{1,32}$")


@router.get("/{symbol}.png")
async def get_logo(symbol: str) -> Response:
    if not _SYMBOL_RE.match(symbol):
        return Response(status_code=400)

    path = LOGO_DIR / f"{symbol}.png"
    if not path.is_file():
        return Response(status_code=404)

    return FileResponse(
        path,
        media_type="image/png",
        headers={"Cache-Control": "public, max-age=604800, immutable"},
    )
