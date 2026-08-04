"""
Fundamental screener API — BUILD_PLAN.md Prompt 4.

Screening itself (run/presets/share-read/export) requires no login: this
is the public informational tool the whole product is built around, and
none of it exposes per-user data. Rule 5 (IndianAPI only from background
jobs) is satisfied by construction — nothing here calls IndianApiClient,
only the Redis-cached snapshot (app/services/screener/snapshot.py) built
by the worker. Rule 3 (no eval/exec) is satisfied by construction too —
every query, preset or user-built, goes through parse_query() and the
tree-walking evaluator, never string-built SQL or a dynamic expression.

POST /screener/share deliberately skips CSRF verification (see
app/api/deps.py's verify_csrf) — it must work for logged-out visitors
(BUILD_PLAN: "shareable URLs that work for user-built queries, not only
presets"), who never have a CSRF cookie. The blast radius of a forged
cross-site share-create is an extra row in a public screens table, not
exposure or mutation of anything user-specific; when a session *is*
present the created screen is still attributed to that user for a future
"my screens" feature, but that attribution isn't privileged data either.
"""

from __future__ import annotations

import io
import secrets
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.responses import StreamingResponse
from pydantic import BaseModel, Field, ValidationError
from sqlalchemy.orm import Session

from app.api.deps import get_current_user_optional, get_db
from app.core.disclaimers import SCREENING_DISCLAIMER
from app.models.users import Account, Screen
from app.services.screener.evaluator import run_screen
from app.services.screener.export import build_csv_bytes, build_xlsx_bytes
from app.services.screener.metrics import METRICS
from app.services.screener.presets import PRESETS
from app.services.screener.query import (
    Operator,
    QueryNode,
    QueryTooComplexError,
    UnknownMetricError,
    parse_query,
)
from app.services.screener.snapshot import get_cached_snapshot
from app.services.screener.sorting import sort_results

router = APIRouter(prefix="/screener", tags=["screener"])

_QUERY_ERRORS = (QueryTooComplexError, UnknownMetricError, ValidationError, ValueError)


def _parse_or_400(raw_query: dict) -> QueryNode:
    try:
        return parse_query(raw_query)
    except _QUERY_ERRORS as exc:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, f"Invalid query: {exc}") from exc


class ScreenerRunRequest(BaseModel):
    query: dict
    sort_by: str | None = None
    sort_dir: Literal["asc", "desc"] = "asc"
    limit: int | None = Field(default=None, ge=1, le=100)
    offset: int = Field(default=0, ge=0)


class ScreenerRunResponse(BaseModel):
    results: list[dict]
    total_matched: int
    returned: int
    snapshot_refreshed_at: str | None
    disclaimer: str


class ShareCreateRequest(BaseModel):
    name: str = Field(min_length=1, max_length=128)
    type: Literal["fundamental", "technical"]
    query: dict


class ShareCreateResponse(BaseModel):
    share_slug: str
    name: str
    type: str


class ShareGetResponse(BaseModel):
    name: str
    type: str
    query: dict
    is_preset: bool


class PresetPublic(BaseModel):
    slug: str
    name: str
    description: str
    type: str = "fundamental"
    # The preset's actual query, so the UI can load it into the rule
    # builder and let the reader see and edit what it filters on.
    query: dict


class ExportRequest(BaseModel):
    query: dict
    format: Literal["csv", "xlsx"] = "csv"


@router.get("/metrics")
def list_metrics() -> dict:
    """
    The whitelisted metric registry and operator vocabulary, as data.

    Exists so the rule builder in the UI is generated from the same
    registry the evaluator enforces, rather than a hand-maintained copy.
    A duplicated list would drift the moment a metric is added or
    retired: the UI would either offer something the evaluator rejects
    with a 422, or silently hide something that works. Rule 3's whole
    point is one whitelist, in one place -- that applies to what the
    interface offers as much as to what the parser accepts.

    Public and unauthenticated, like the rest of screening.
    """
    return {
        "metrics": [
            {
                "name": name,
                "display_name": definition.display_name,
                "unit": definition.unit,
                "category": definition.category.value,
            }
            for name, definition in METRICS.items()
        ],
        "operators": [operator.value for operator in Operator],
    }


@router.get("/presets", response_model=list[PresetPublic])
def list_presets() -> list[PresetPublic]:
    """
    Presets with their queries attached.

    The query travels with the preset so the UI can *load it into the
    rule builder* rather than run an opaque named thing. That matters
    beyond convenience: a preset the user can see and then edit teaches
    what the rules mean, while a button that silently produces a list
    asks to be trusted. Presets get no special trust here either -- the
    same query goes through the same parse_query() on the way back in.
    """
    return [
        PresetPublic(slug=p.slug, name=p.name, description=p.description, query=p.query)
        for p in PRESETS
    ]


@router.post("/run", response_model=ScreenerRunResponse)
def run_screen_endpoint(
    body: ScreenerRunRequest, db: Session = Depends(get_db)
) -> ScreenerRunResponse:
    query = _parse_or_400(body.query)
    rows, refreshed_at = get_cached_snapshot(db)
    matched = run_screen(query, rows)

    if body.sort_by is not None:
        matched = sort_results(matched, body.sort_by, body.sort_dir)

    total_matched = len(matched)
    page = (
        matched[body.offset : body.offset + body.limit]
        if body.limit is not None
        else matched[body.offset :]
    )

    return ScreenerRunResponse(
        results=page,
        total_matched=total_matched,
        returned=len(page),
        snapshot_refreshed_at=refreshed_at,
        disclaimer=SCREENING_DISCLAIMER,
    )


def _generate_unique_share_slug(db: Session) -> str:
    for _ in range(5):
        slug = secrets.token_urlsafe(6)[:8]
        if db.query(Screen).filter(Screen.share_slug == slug).first() is None:
            return slug
    raise HTTPException(
        status.HTTP_500_INTERNAL_SERVER_ERROR,
        "Could not generate a unique share link, please retry",
    )


@router.post("/share", response_model=ShareCreateResponse, status_code=201)
def create_share(
    body: ShareCreateRequest,
    db: Session = Depends(get_db),
    user: Account | None = Depends(get_current_user_optional),
) -> ShareCreateResponse:
    _parse_or_400(
        body.query
    )  # validated, but the raw dict is what's stored -- round-trips byte-for-byte

    slug = _generate_unique_share_slug(db)
    screen = Screen(
        user_id=user.id if user else None,
        name=body.name,
        type=body.type,
        query_json=body.query,
        is_preset=False,
        share_slug=slug,
    )
    db.add(screen)
    db.commit()
    return ShareCreateResponse(share_slug=slug, name=body.name, type=body.type)


@router.get("/share/{slug}", response_model=ShareGetResponse)
def get_share(slug: str, db: Session = Depends(get_db)) -> ShareGetResponse:
    screen = db.query(Screen).filter(Screen.share_slug == slug).one_or_none()
    if screen is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Shared screen not found")
    return ShareGetResponse(
        name=screen.name, type=screen.type, query=screen.query_json, is_preset=screen.is_preset
    )


@router.post("/export")
def export_results(body: ExportRequest, db: Session = Depends(get_db)) -> StreamingResponse:
    query = _parse_or_400(body.query)
    rows, _ = get_cached_snapshot(db)
    matched = run_screen(query, rows)

    if body.format == "csv":
        content = build_csv_bytes(matched)
        media_type = "text/csv"
        filename = "screener_results.csv"
    else:
        content = build_xlsx_bytes(matched)
        media_type = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
        filename = "screener_results.xlsx"

    return StreamingResponse(
        io.BytesIO(content),
        media_type=media_type,
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )
