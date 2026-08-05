"""
Learning layer endpoints -- BUILD_PLAN.md Prompt 8, Slice B.

Glossary and article routes are public (a definition shouldn't require an
account to read); progress routes require auth, since "what has this
person viewed" only means something for a specific person, and every
query in app/services/learning.py filters by the authenticated user's id
at the query level (CLAUDE.md rule 7), same as watchlist/alerts.

Every glossary and article response carries the informational disclaimer
(CLAUDE.md rule 4) -- confirmed with the user rather than assumed: simpler
and more consistent than a per-term judgement call about which entries
are "signal-adjacent enough" to need it.
"""

from __future__ import annotations

from datetime import datetime

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app.api.deps import get_current_user, get_db, verify_csrf
from app.core.disclaimers import SCREENING_DISCLAIMER
from app.models.users import Account
from app.services import learning as learning_service

router = APIRouter(prefix="/learn", tags=["learn"])


class GlossaryTermPublic(BaseModel):
    term: str
    slug: str
    short_definition: str
    long_explanation: str | None
    category: str | None

    model_config = {"from_attributes": True}


class ArticleSummary(BaseModel):
    slug: str
    title: str
    category: str | None

    model_config = {"from_attributes": True}


class ProgressRequest(BaseModel):
    slug: str


class ProgressItemPublic(BaseModel):
    term_or_article_slug: str
    viewed_at: datetime

    model_config = {"from_attributes": True}


# --------------------------------------------------------------------------
# Glossary
# --------------------------------------------------------------------------


@router.get("/glossary")
def list_glossary(q: str | None = None, db: Session = Depends(get_db)) -> dict:
    terms = learning_service.list_glossary(db, q)
    return {
        "terms": [GlossaryTermPublic.model_validate(t).model_dump() for t in terms],
        "disclaimer": SCREENING_DISCLAIMER,
    }


@router.get("/glossary/{slug}")
def get_glossary_term(slug: str, db: Session = Depends(get_db)) -> dict:
    term = learning_service.get_glossary_term(db, slug)
    if term is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Unknown glossary term")
    return {
        **GlossaryTermPublic.model_validate(term).model_dump(),
        "disclaimer": SCREENING_DISCLAIMER,
    }


# --------------------------------------------------------------------------
# Articles
# --------------------------------------------------------------------------


@router.get("/articles")
def list_articles(db: Session = Depends(get_db)) -> dict:
    articles = learning_service.list_articles(db)
    return {
        "articles": [ArticleSummary.model_validate(a).model_dump() for a in articles],
        "disclaimer": SCREENING_DISCLAIMER,
    }


@router.get("/articles/{slug}")
def get_article(slug: str, db: Session = Depends(get_db)) -> dict:
    article = learning_service.get_article(db, slug)
    if article is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Unknown article")
    return {**article, "disclaimer": SCREENING_DISCLAIMER}


# --------------------------------------------------------------------------
# Progress
# --------------------------------------------------------------------------


@router.post("/progress", dependencies=[Depends(verify_csrf)])
def record_progress(
    body: ProgressRequest,
    db: Session = Depends(get_db),
    user: Account = Depends(get_current_user),
) -> dict:
    recorded = learning_service.record_view(db, user.id, body.slug)
    if not recorded:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Unknown glossary term or article slug")
    return {"recorded": True}


@router.get("/progress", response_model=list[ProgressItemPublic])
def list_progress(db: Session = Depends(get_db), user: Account = Depends(get_current_user)) -> list:
    return learning_service.list_progress(db, user.id)
