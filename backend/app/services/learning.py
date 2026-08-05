"""
Learning layer service -- BUILD_PLAN.md Prompt 8, Slice B.

Reads/writes the three tables that have existed since Prompt 2 but that
nothing touched until now: `content.glossary_terms`, `content.learn_articles`,
`users.learning_progress`.

Two non-negotiables from BUILD_PLAN, both handled structurally rather than
left to reviewer discipline:

**Strictly definitional, never advisory.** `FORBIDDEN_PHRASES` below is
the single list both the seed script (fails fast, before a bad row is
ever written) and the test suite (fails loudly, over whatever is actually
in the database) check against -- one place, not two lists that can
drift. `undervalued`/`overvalued` are in the list deliberately: they read
as descriptive but assert a judgement about price this app must not make.
A glossary entry for P/E may say what a high or low ratio *is*; it may
not say what a high one *means for you*.

**No gamification.** `record_view` is an upsert on the
`(user_id, term_or_article_slug)` unique constraint (migration
9326d4468538), not an insert -- there is exactly one row per
person-per-slug, ever. `list_progress` returns that row set as-is: which
slugs, and when each was last seen. It does not compute a count, a
percentage, a streak, or anything derived from "total slugs that exist" --
BUILD_PLAN forbids mechanics that manufacture urgency to return, and the
cheapest way to honour that is for this module to never compute the
numbers such a mechanic would need in the first place.
"""

from __future__ import annotations

import datetime as dt
import re
import uuid as uuid_module

from sqlalchemy import select
from sqlalchemy.dialects.postgresql import insert as pg_insert
from sqlalchemy.orm import Session

from app.models.content import GlossaryTerm, LearnArticle
from app.models.users import LearningProgress
from app.services.sanitize import render_markdown_safe

# Checked as whole-phrase, case-insensitive matches against a naive
# ASCII lowercase of the text -- not stemmed, not NLP. Deliberately
# simple: this is a fast, legible backstop against directive phrasing
# slipping into content that must stay strictly definitional, not a
# general-purpose advice detector. See the module docstring for why
# `undervalued`/`overvalued` are here even though they read as
# descriptive.
FORBIDDEN_PHRASES: tuple[str, ...] = (
    "you should",
    "we recommend",
    "buy",
    "sell",
    "invest in",
    "target price",
    "undervalued",
    "overvalued",
    "good time to",
    "must own",
)

_FORBIDDEN_PATTERNS = [
    re.compile(r"\b" + re.escape(phrase) + r"\b") for phrase in FORBIDDEN_PHRASES
]


def find_forbidden_phrases(text: str) -> list[str]:
    """Every forbidden phrase actually present in `text`, for a specific,
    actionable failure message rather than a bare pass/fail."""
    lowered = text.lower()
    return [
        phrase
        for phrase, pattern in zip(FORBIDDEN_PHRASES, _FORBIDDEN_PATTERNS, strict=True)
        if pattern.search(lowered)
    ]


# --------------------------------------------------------------------------
# Glossary
# --------------------------------------------------------------------------


def list_glossary(db: Session, q: str | None = None) -> list[GlossaryTerm]:
    """All terms, or a case-insensitive substring match over term and
    short_definition. ILIKE over a few dozen rows, not full-text search --
    see the module's sibling doc (docs/PROMPT8_PLAN.md) for why that's
    the right call at this corpus size and the explicit note to revisit
    if it grows an order of magnitude."""
    stmt = select(GlossaryTerm).order_by(GlossaryTerm.term.asc())
    if q:
        pattern = f"%{q}%"
        stmt = stmt.where(
            GlossaryTerm.term.ilike(pattern) | GlossaryTerm.short_definition.ilike(pattern)
        )
    return list(db.execute(stmt).scalars())


def get_glossary_term(db: Session, slug: str) -> GlossaryTerm | None:
    return db.execute(select(GlossaryTerm).where(GlossaryTerm.slug == slug)).scalar_one_or_none()


# --------------------------------------------------------------------------
# Articles
# --------------------------------------------------------------------------


def list_articles(db: Session) -> list[LearnArticle]:
    """Index only -- the router's response model deliberately excludes
    content_markdown, so a listing page never ships every article body to
    render one line of text per row."""
    return list(db.execute(select(LearnArticle).order_by(LearnArticle.title.asc())).scalars())


def get_article(db: Session, slug: str) -> dict[str, object] | None:
    """The one place `content_markdown` is rendered -- server-side, through
    the same sanitizer built in Prompt 2 for exactly this, so the client
    never receives raw markdown or unsanitised HTML to render itself."""
    article = db.execute(select(LearnArticle).where(LearnArticle.slug == slug)).scalar_one_or_none()
    if article is None:
        return None
    return {
        "slug": article.slug,
        "title": article.title,
        "category": article.category,
        "html": render_markdown_safe(article.content_markdown),
    }


# --------------------------------------------------------------------------
# Progress
# --------------------------------------------------------------------------


def _slug_exists(db: Session, slug: str) -> bool:
    """A progress row must point at something real -- otherwise the
    endpoint becomes a place to write arbitrary strings tied to a user id
    with no corresponding content, and `list_progress` would surface
    dangling references a UI can't resolve to anything."""
    return (
        db.execute(select(GlossaryTerm.id).where(GlossaryTerm.slug == slug)).first() is not None
        or db.execute(select(LearnArticle.id).where(LearnArticle.slug == slug)).first() is not None
    )


def record_view(db: Session, user_id: uuid_module.UUID, slug: str) -> bool:
    """Upserts the (user_id, slug) row's viewed_at to now. Returns False
    (no write) if the slug isn't a real glossary term or article -- the
    router turns that into a 404, same as GET .../{slug} would for the
    content itself.

    An upsert via ON CONFLICT DO UPDATE, not select-then-write: the
    unique constraint exists so there is exactly one row per
    person-per-slug, and a naive "look for a row, insert if absent" has a
    genuine race between two near-simultaneous requests (a page that
    fires the same "mark as viewed" call from two mounted components,
    say) that ON CONFLICT closes by construction instead of by hoping the
    requests don't overlap.
    """
    if not _slug_exists(db, slug):
        return False

    now = dt.datetime.now(dt.UTC)
    stmt = pg_insert(LearningProgress).values(
        user_id=user_id, term_or_article_slug=slug, viewed_at=now
    )
    stmt = stmt.on_conflict_do_update(
        constraint="uq_learning_progress_user_slug",
        set_={"viewed_at": now},
    )
    db.execute(stmt)
    db.commit()
    return True


def list_progress(db: Session, user_id: uuid_module.UUID) -> list[LearningProgress]:
    """Every slug this person has viewed, most recent first. Exactly the
    stored rows -- no count, no percentage of any total, no streak. See
    the module docstring."""
    stmt = (
        select(LearningProgress)
        .where(LearningProgress.user_id == user_id)
        .order_by(LearningProgress.viewed_at.desc())
    )
    return list(db.execute(stmt).scalars())
