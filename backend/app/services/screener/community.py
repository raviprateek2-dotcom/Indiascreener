"""
Community screens — Prompt 17 Slice C. Publishing, discovery, cloning,
and reporting for user-built screens shared to a public feed.

Every screen here, published or not, still goes through the exact same
parse_query() whitelist as any other query -- Rule 3 doesn't get
diluted just because a query came from another user rather than the
current one. Names and descriptions are sanitised through
app/services/sanitize.py's sanitize_plain_text before ever being
stored, not at read time (same discipline as CLAUDE.md rule 2's
field-stripping: strip before storage, never rely on stripping at
render time).

Cloning always INSERTs a new Screen row and never mutates the source:
that's the whole guarantee this slice's own verify bar asks for ("A's
original is byte-identical" after B clones and edits) -- there's no
code path here that updates an existing screen's query_json/name/
description except publish_screen, which only ever touches the
authenticated owner's own row.
"""

from __future__ import annotations

import datetime as dt
import secrets
import uuid

from sqlalchemy.orm import Session

from app.models.users import Account, Screen, ScreenReport
from app.services.sanitize import sanitize_plain_text
from app.services.screener.evaluator import run_screen
from app.services.screener.query import parse_query
from app.services.screener.snapshot import get_cached_snapshot


class NotOwnerError(Exception):
    """A caller tried to modify a screen they don't own -- surfaced as
    a 403 by the router, not a generic 500."""


def _generate_unique_share_slug(db: Session) -> str:
    for _ in range(5):
        slug = secrets.token_urlsafe(6)[:8]
        if db.query(Screen).filter(Screen.share_slug == slug).first() is None:
            return slug
    raise RuntimeError("Could not generate a unique share link, please retry")


def _creator_handle(screen: Screen, handles_by_user_id: dict[uuid.UUID, str | None]) -> str | None:
    """ "Anonymous" for a screen with no owner (shouldn't happen for a
    published one, but degrades safely) or an owner who hasn't set a
    handle -- never the account's email. See migration 346dc8d5bda7's
    docstring for why there's no handle-setting UI yet."""
    if screen.user_id is None or screen.user_id not in handles_by_user_id:
        return None
    return handles_by_user_id[screen.user_id] or "Anonymous"


def _live_match_count(rows: list[dict], query_json: dict) -> int | None:
    """None (not 0, not an error) for a screen whose stored query no
    longer validates -- e.g. it references a metric retired since it
    was published. A single broken screen must not break the whole
    discovery feed."""
    try:
        parsed = parse_query(query_json)
        return len(run_screen(parsed, rows))
    except Exception:  # noqa: BLE001 -- deliberately broad, see docstring
        return None


def discover_feed(
    db: Session, *, sort: str = "popularity", limit: int = 20, offset: int = 0
) -> list[dict]:
    """Public screens only (is_public=True), sorted by usage_count
    (popularity) or updated_at (recency). Live match count is computed
    fresh against the current cached snapshot on every call, not
    stored -- a stale count from when the screen was published would
    be actively misleading (Nifty 250 membership and company
    fundamentals both change over time).

    `share_slug IS NOT NULL` is a real filter, not defensive noise:
    `Screen.share_slug` is nullable at the schema level (a screen has
    none until actually shared via POST /screener/share), and an
    `is_public=True` row with no slug has genuinely reached the feed
    before -- a stray debug script left one in the dev DB, and every
    item here was unconditionally parsed into a non-nullable
    `share_slug: str` response model, 500ing the whole feed for every
    visitor over one bad row. A public screen with no slug can't be
    linked to or cloned anyway, so excluding it here is correct, not
    just defensive -- there's nothing a real user could do with it."""
    query = db.query(Screen).filter(Screen.is_public.is_(True), Screen.share_slug.isnot(None))
    query = (
        query.order_by(Screen.usage_count.desc(), Screen.updated_at.desc())
        if sort == "popularity"
        else query.order_by(Screen.updated_at.desc())
    )
    screens = query.offset(offset).limit(limit).all()

    # Batched, not one db.get(Account, ...) per screen -- a page of 100
    # screens used to mean 100 extra round trips just for the byline.
    user_ids = {screen.user_id for screen in screens if screen.user_id is not None}
    handles_by_user_id: dict[uuid.UUID, str | None] = (
        dict(db.query(Account.id, Account.handle).filter(Account.id.in_(user_ids)).all())
        if user_ids
        else {}
    )

    rows, _refreshed_at = get_cached_snapshot(db)
    return [
        {
            "share_slug": screen.share_slug,
            "name": screen.name,
            "description": screen.description,
            "type": screen.type,
            "creator_handle": _creator_handle(screen, handles_by_user_id),
            "match_count": _live_match_count(rows, screen.query_json),
            "usage_count": screen.usage_count,
            "updated_at": screen.updated_at.isoformat(),
        }
        for screen in screens
    ]


def publish_screen(
    db: Session,
    *,
    share_slug: str,
    user: Account,
    is_public: bool,
    name: str | None = None,
    description: str | None = None,
) -> Screen | None:
    """Owner-only visibility/metadata update on an EXISTING screen --
    never creates a row (that's POST /screener/share) and never
    touches query_json (a published screen's query is fixed at
    creation/clone time; editing the query itself means cloning it,
    per this slice's own "clone and edit" framing, not silently
    mutating something others may already be looking at on the feed).
    """
    screen = db.query(Screen).filter(Screen.share_slug == share_slug).one_or_none()
    if screen is None:
        return None
    if screen.user_id != user.id:
        raise NotOwnerError("You can only publish or edit your own screens")
    if name is not None:
        screen.name = sanitize_plain_text(name)
    if description is not None:
        screen.description = sanitize_plain_text(description)
    screen.is_public = is_public
    screen.updated_at = dt.datetime.now(dt.UTC)
    db.commit()
    db.refresh(screen)
    return screen


def clone_screen(db: Session, *, share_slug: str, user: Account) -> Screen | None:
    """Copies a public screen to the caller's own account as a new,
    private-by-default row with its own share_slug. The source screen
    is never modified -- see this module's docstring."""
    source = (
        db.query(Screen)
        .filter(Screen.share_slug == share_slug, Screen.is_public.is_(True))
        .one_or_none()
    )
    if source is None:
        return None
    now = dt.datetime.now(dt.UTC)
    clone = Screen(
        user_id=user.id,
        name=source.name,
        type=source.type,
        query_json=source.query_json,
        description=source.description,
        is_preset=False,
        is_public=False,
        share_slug=_generate_unique_share_slug(db),
        cloned_from_id=source.id,
        created_at=now,
        updated_at=now,
    )
    db.add(clone)
    db.commit()
    db.refresh(clone)
    return clone


def report_screen(
    db: Session, *, share_slug: str, reason: str, reporter: Account | None
) -> ScreenReport | None:
    """Reporting doesn't require an account -- abuse reports shouldn't
    have a login wall (reporter_user_id is nullable on ScreenReport for
    exactly this)."""
    screen = db.query(Screen).filter(Screen.share_slug == share_slug).one_or_none()
    if screen is None:
        return None
    report = ScreenReport(
        screen_id=screen.id,
        reporter_user_id=reporter.id if reporter else None,
        reason=sanitize_plain_text(reason),
        created_at=dt.datetime.now(dt.UTC),
        status="pending",
    )
    db.add(report)
    db.commit()
    db.refresh(report)
    return report


def record_usage(db: Session, *, share_slug: str) -> None:
    """Increments usage_count on real access via the share link --
    what "sortable by popularity" is sorting on. Silently a no-op for
    an unknown slug; the caller (GET /screener/share/{slug}) already
    404s separately before this would ever be reached with a bad slug
    in practice."""
    screen = db.query(Screen).filter(Screen.share_slug == share_slug).one_or_none()
    if screen is None:
        return
    screen.usage_count += 1
    db.commit()
