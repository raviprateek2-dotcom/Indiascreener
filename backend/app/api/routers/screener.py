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
from datetime import UTC, datetime
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, Query, status
from fastapi.responses import StreamingResponse
from pydantic import BaseModel, Field, ValidationError
from sqlalchemy.orm import Session

from app.api.deps import (
    get_current_user,
    get_current_user_optional,
    get_db,
    require_tier,
    verify_csrf,
)
from app.core.disclaimers import SCREENING_DISCLAIMER
from app.models.users import Account, Screen
from app.services.rate_limit import check_tier_rate_limit
from app.services.sanitize import sanitize_plain_text
from app.services.screener import community
from app.services.screener.dsl import DslParseError, get_metric_aliases, parse_dsl, render_dsl
from app.services.screener.evaluator import diagnose_empty_query, run_screen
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
from app.services.subscription import effective_tier, get_limits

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
    limit: int | None = Field(default=None, ge=1, le=1000)
    offset: int = Field(default=0, ge=0)


class ScreenerRunResponse(BaseModel):
    results: list[dict]
    total_matched: int
    returned: int
    snapshot_refreshed_at: str | None
    disclaimer: str
    # Prompt 17 Slice D -- only populated when total_matched is 0 and
    # the query shape allows a real diagnosis (see
    # evaluator.diagnose_empty_query's own docstring for when it can't).
    empty_state_hint: dict | None = None


class ShareCreateRequest(BaseModel):
    name: str = Field(min_length=1, max_length=128)
    type: Literal["fundamental", "technical"]
    query: dict
    # Prompt 17 Slice C -- a share is private (not on the discovery
    # feed) unless explicitly published. description is optional public
    # context shown alongside the name on the feed.
    is_public: bool = False
    description: str | None = Field(default=None, max_length=1000)


class ShareCreateResponse(BaseModel):
    share_slug: str
    name: str
    type: str


class ShareGetResponse(BaseModel):
    name: str
    type: str
    query: dict
    is_preset: bool


class DiscoverFeedItem(BaseModel):
    share_slug: str
    name: str
    description: str | None
    type: str
    creator_handle: str | None
    match_count: int | None
    usage_count: int
    updated_at: str


class MyScreenItem(BaseModel):
    """Prompt 20 -- the screener_trigger alert picker (and general
    screen management) needs a way to list a user's own saved screens;
    nothing exposed this before (share/discover/clone/publish only)."""

    id: str
    name: str
    type: str
    description: str | None
    is_public: bool
    share_slug: str | None
    updated_at: str


class PublishScreenRequest(BaseModel):
    is_public: bool
    name: str | None = Field(default=None, min_length=1, max_length=128)
    description: str | None = Field(default=None, max_length=1000)


class CloneScreenResponse(BaseModel):
    share_slug: str
    name: str
    type: str


class ReportScreenRequest(BaseModel):
    reason: str = Field(min_length=1, max_length=1000)


class PresetWithLiveCount(BaseModel):
    slug: str
    name: str
    description: str
    # None (not 0) for a preset whose query fails to evaluate against
    # the current snapshot -- same "flag, don't fabricate" posture as
    # community.py's _live_match_count, which this mirrors.
    match_count: int | None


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


class DslParseRequest(BaseModel):
    text: str = Field(min_length=1, max_length=2000)


class DslParseResponse(BaseModel):
    query: dict


class DslRenderRequest(BaseModel):
    query: dict


class DslRenderResponse(BaseModel):
    text: str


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


@router.get("/dsl/autocomplete", dependencies=[Depends(require_tier("pro"))])
def dsl_autocomplete(db: Session = Depends(get_db)) -> dict:
    """
    Metric names (display name + every real alias), operators, and each
    metric's real min/max over the current cached snapshot -- computed
    from live data, not hardcoded, so a suggested range always reflects
    what the screener would actually match against right now.

    Public and unauthenticated, same as /metrics and /presets: this is
    just a richer view of the same whitelisted registry, not anything
    user-specific.
    """
    aliases_by_metric = get_metric_aliases()

    rows, _refreshed_at = get_cached_snapshot(db)
    ranges: dict[str, dict[str, float]] = {}
    for name, definition in METRICS.items():
        values = [
            row[definition.snapshot_field]
            for row in rows
            if row.get(definition.snapshot_field) is not None
        ]
        if values:
            ranges[name] = {"min": min(values), "max": max(values)}

    return {
        "metrics": [
            {
                "name": name,
                "display_name": definition.display_name,
                "aliases": sorted(
                    set(aliases_by_metric.get(name, []) + [definition.display_name.lower()])
                ),
                "unit": definition.unit,
                "category": definition.category.value,
                "range": ranges.get(name),
            }
            for name, definition in METRICS.items()
        ],
        "operators": [operator.value for operator in Operator] + ["between"],
    }


@router.post(
    "/dsl/parse", response_model=DslParseResponse, dependencies=[Depends(require_tier("pro"))]
)
def dsl_parse(body: DslParseRequest) -> DslParseResponse:
    """
    Parses DSL text into the same structured query JSON the visual
    builder produces. Rule 3 is enforced twice here, not once: dsl.py's
    tokeniser/parser never eval/exec, and its output is still run
    through parse_query() -- the exact same gate a visual-builder query
    goes through -- before being returned, so a bug in the DSL layer
    can only make it wrongly reject a query, never wrongly accept one
    past the real whitelist. Returns the structured query, not results
    -- the caller runs it via POST /screener/run same as any other
    query, visual or DSL.
    """
    try:
        raw_query = parse_dsl(body.text)
    except DslParseError as exc:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, str(exc)) from exc
    query = _parse_or_400(raw_query)
    return DslParseResponse(query=query.model_dump())


@router.post(
    "/dsl/render", response_model=DslRenderResponse, dependencies=[Depends(require_tier("pro"))]
)
def dsl_render(body: DslRenderRequest) -> DslRenderResponse:
    """
    The inverse of /dsl/parse -- structured query JSON to DSL text, for
    visual -> DSL sync. Validates the incoming query through the same
    parse_query() gate first (never renders text from an unvalidated
    shape), then renders the validated model back to a dict for
    render_dsl, which only ever reads real fields off it.
    """
    query = _parse_or_400(body.query)
    return DslRenderResponse(text=render_dsl(query.model_dump()))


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


@router.get("/presets/live", response_model=list[PresetWithLiveCount])
def list_presets_with_live_counts(db: Session = Depends(get_db)) -> list[PresetWithLiveCount]:
    """Prompt 19 -- the home page's quick-screens grid needs a real
    count, not just a name, or "quick" would be a promise this can't
    keep. Mirrors community.py's discover_feed: same cached snapshot,
    same run_screen, same None-not-zero posture for a preset whose
    query somehow fails to evaluate (shouldn't happen for a reviewed
    preset, but a broken one must not silently show 0 results, which
    reads as "nothing matches" rather than "couldn't be computed")."""
    rows, _refreshed_at = get_cached_snapshot(db)
    results = []
    for preset in PRESETS:
        try:
            parsed = parse_query(preset.query)
            match_count: int | None = len(run_screen(parsed, rows))
        except _QUERY_ERRORS:
            match_count = None
        results.append(
            PresetWithLiveCount(
                slug=preset.slug,
                name=preset.name,
                description=preset.description,
                match_count=match_count,
            )
        )
    return results


@router.post(
    "/run", response_model=ScreenerRunResponse, dependencies=[Depends(check_tier_rate_limit)]
)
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

    hint = diagnose_empty_query(query, rows) if total_matched == 0 else None

    return ScreenerRunResponse(
        results=page,
        total_matched=total_matched,
        returned=len(page),
        snapshot_refreshed_at=refreshed_at,
        disclaimer=SCREENING_DISCLAIMER,
        empty_state_hint=hint,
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


@router.post(
    "/share",
    response_model=ShareCreateResponse,
    status_code=201,
    dependencies=[Depends(check_tier_rate_limit)],
)
def create_share(
    body: ShareCreateRequest,
    db: Session = Depends(get_db),
    user: Account | None = Depends(get_current_user_optional),
) -> ShareCreateResponse:
    _parse_or_400(
        body.query
    )  # validated, but the raw dict is what's stored -- round-trips byte-for-byte

    if user is not None:
        tier = effective_tier(user)
        max_screens = get_limits(tier)["max_screens"]
        if max_screens is not None:
            from sqlalchemy import func

            existing = (
                db.query(func.count(Screen.id))
                .filter(Screen.user_id == user.id, Screen.is_preset.is_(False))
                .scalar()
            )
            if existing >= max_screens:
                raise HTTPException(
                    status.HTTP_403_FORBIDDEN,
                    detail={
                        "error": "upgrade_required",
                        "current_tier": tier,
                        "required_tier": ["pro"],
                        "message": f"Free plan allows up to {max_screens} saved screens.",
                    },
                )

    slug = _generate_unique_share_slug(db)
    now = datetime.now(UTC)
    screen = Screen(
        user_id=user.id if user else None,
        name=sanitize_plain_text(body.name),
        type=body.type,
        query_json=body.query,
        description=sanitize_plain_text(body.description) if body.description else None,
        is_preset=False,
        # A share created by a logged-out visitor can never be public --
        # there'd be no owner to attribute it to on the discovery feed,
        # and no account to later moderate it against.
        is_public=body.is_public if user else False,
        share_slug=slug,
        created_at=now,
        updated_at=now,
    )
    db.add(screen)
    db.commit()
    return ShareCreateResponse(share_slug=slug, name=screen.name, type=body.type)


@router.get("/share/{slug}", response_model=ShareGetResponse)
def get_share(slug: str, db: Session = Depends(get_db)) -> ShareGetResponse:
    screen = db.query(Screen).filter(Screen.share_slug == slug).one_or_none()
    if screen is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Shared screen not found")
    community.record_usage(db, share_slug=slug)
    return ShareGetResponse(
        name=screen.name, type=screen.type, query=screen.query_json, is_preset=screen.is_preset
    )


@router.get(
    "/discover",
    response_model=list[DiscoverFeedItem],
    dependencies=[Depends(check_tier_rate_limit)],
)
def discover_screens(
    sort: Literal["popularity", "recency"] = "popularity",
    limit: int = Query(default=20, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
    db: Session = Depends(get_db),
) -> list[DiscoverFeedItem]:
    """Public screens feed. Unauthenticated, like the rest of
    screening -- browsing what others have published doesn't expose
    anything about the viewer."""
    return [
        DiscoverFeedItem(**item)
        for item in community.discover_feed(db, sort=sort, limit=limit, offset=offset)
    ]


@router.get("/screens/mine", response_model=list[MyScreenItem])
def list_my_screens(
    db: Session = Depends(get_db), user: Account = Depends(get_current_user)
) -> list[MyScreenItem]:
    """Every screen owned by the current user, newest first. Filtered
    by user_id at the query level (Rule 7) -- this is the endpoint the
    screener_trigger alert picker (Prompt 20) uses to list candidates."""
    rows = (
        db.query(Screen)
        .filter(Screen.user_id == user.id, Screen.is_preset.is_(False))
        .order_by(Screen.updated_at.desc())
        .all()
    )
    return [
        MyScreenItem(
            id=str(row.id),
            name=row.name,
            type=row.type,
            description=row.description,
            is_public=row.is_public,
            share_slug=row.share_slug,
            updated_at=row.updated_at.isoformat(),
        )
        for row in rows
    ]


@router.patch(
    "/screens/{slug}", response_model=ShareCreateResponse, dependencies=[Depends(verify_csrf)]
)
def publish_screen(
    slug: str,
    body: PublishScreenRequest,
    db: Session = Depends(get_db),
    user: Account = Depends(get_current_user),
) -> ShareCreateResponse:
    """Owner-only: publish/unpublish an existing screen, optionally
    updating its name or description. Requires login (a screen created
    by a logged-out visitor has no owner to check against, so it can
    never be published after the fact -- see create_share)."""
    try:
        screen = community.publish_screen(
            db,
            share_slug=slug,
            user=user,
            is_public=body.is_public,
            name=body.name,
            description=body.description,
        )
    except community.NotOwnerError as exc:
        raise HTTPException(status.HTTP_403_FORBIDDEN, str(exc)) from exc
    if screen is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Screen not found")
    return ShareCreateResponse(
        share_slug=screen.share_slug or slug, name=screen.name, type=screen.type
    )


@router.post(
    "/screens/{slug}/clone",
    response_model=CloneScreenResponse,
    status_code=201,
    dependencies=[Depends(verify_csrf)],
)
def clone_screen(
    slug: str, db: Session = Depends(get_db), user: Account = Depends(get_current_user)
) -> CloneScreenResponse:
    """Copies a public screen to the caller's own account. Requires
    login -- a clone needs a real owner. The source screen is never
    modified by this (see community.clone_screen's docstring)."""
    clone = community.clone_screen(db, share_slug=slug, user=user)
    if clone is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Public screen not found")
    return CloneScreenResponse(share_slug=clone.share_slug or "", name=clone.name, type=clone.type)


@router.post("/screens/{slug}/report", status_code=201)
def report_screen(
    slug: str,
    body: ReportScreenRequest,
    db: Session = Depends(get_db),
    user: Account | None = Depends(get_current_user_optional),
) -> dict:
    """Reporting a public screen for abuse/spam. No login required --
    same reasoning as POST /screener/share skipping CSRF: reporting
    abuse shouldn't have a barrier, and the blast radius of a forged
    report is a row in an admin review queue, not exposure or mutation
    of anything user-specific."""
    report = community.report_screen(db, share_slug=slug, reason=body.reason, reporter=user)
    if report is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Screen not found")
    return {"message": "Report submitted for review"}


@router.post("/export", dependencies=[Depends(check_tier_rate_limit)])
def export_results(
    body: ExportRequest,
    db: Session = Depends(get_db),
    user: Account | None = Depends(get_current_user_optional),
) -> StreamingResponse:
    query = _parse_or_400(body.query)
    rows, _ = get_cached_snapshot(db)
    matched = run_screen(query, rows)

    watermark = user is None or effective_tier(user) != "pro"

    if body.format == "csv":
        content = build_csv_bytes(matched, watermark=watermark)
        media_type = "text/csv"
        filename = "screener_results.csv"
    else:
        content = build_xlsx_bytes(matched, watermark=watermark)
        media_type = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
        filename = "screener_results.xlsx"

    return StreamingResponse(
        io.BytesIO(content),
        media_type=media_type,
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )
