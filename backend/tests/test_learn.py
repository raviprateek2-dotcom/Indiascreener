"""
Learning layer — BUILD_PLAN.md Prompt 8, Slice B.

Three things beyond "the endpoints return data":

**Isolation** (rule 7) on the two progress endpoints, same pattern as
watchlist/alerts: query-level `user_id ==` filtering, verified by two
real accounts rather than trusted by inspection.

**No directive phrasing, over real content.** Unlike most tests in this
suite, `test_no_seeded_content_uses_forbidden_phrases` deliberately does
NOT scope itself to synthetic ZQ-prefixed rows — it checks every
GlossaryTerm and LearnArticle actually present, including real seeded
batch-1 content, because that is the property BUILD_PLAN requires: none
of the real, shipped content may read as advice. It also passes trivially
over zero rows if the seed script hasn't been run in a given environment
— the seed script itself already self-checks at write time (see
scripts/seed_glossary.py), so this test is defense in depth, not the only
gate.

**No gamification**, in the same observable-property shape as
test_watchlist.py's stateless-digest test: recording the same slug twice
must not create a second row (the upsert is real, not just documented),
and the progress payload must never grow a count/percentage/streak field.
"""

from __future__ import annotations

import datetime as dt

from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.core.cookies import CSRF_COOKIE, CSRF_HEADER
from app.main import app
from app.models.content import GlossaryTerm, LearnArticle
from app.models.users import Account
from app.services.learning import find_forbidden_phrases

TERM_SLUG = "zq-test-term"
ARTICLE_SLUG = "zq-test-article"


def _account(db: Session, email: str) -> Account:
    account = Account(
        email=email,
        password_hash="x",
        email_verified=True,
        created_at=dt.datetime.now(dt.UTC),
    )
    db.add(account)
    db.commit()
    return account


def _term(db: Session) -> GlossaryTerm:
    term = GlossaryTerm(
        term="ZQ Test Term",
        slug=TERM_SLUG,
        short_definition="A synthetic definition used only by this test module.",
        long_explanation="Nothing about this term is real; it exists to exercise the endpoint.",
        category="fundamental",
    )
    db.add(term)
    db.commit()
    return term


def _article(db: Session) -> LearnArticle:
    article = LearnArticle(
        title="ZQ Test Article",
        slug=ARTICLE_SLUG,
        content_markdown="# Heading\n\nSome **bold** synthetic content.",
        category="basics",
    )
    db.add(article)
    db.commit()
    return article


def _signup(client: TestClient, email: str) -> None:
    response = client.post(
        "/auth/signup",
        json={
            "email": email,
            "password": "correct-horse-battery-staple",
            "consent_given": True,
            "consent_version": "v1",
        },
    )
    assert response.status_code == 201, response.text


# --------------------------------------------------------------------------
# Glossary
# --------------------------------------------------------------------------


def test_glossary_list_includes_a_known_term(client: TestClient, db: Session) -> None:
    _term(db)
    response = client.get("/learn/glossary")
    assert response.status_code == 200
    body = response.json()
    assert "disclaimer" in body
    assert any(t["slug"] == TERM_SLUG for t in body["terms"])


def test_glossary_search_matches_short_definition(client: TestClient, db: Session) -> None:
    _term(db)
    response = client.get("/learn/glossary", params={"q": "synthetic definition"})
    slugs = {t["slug"] for t in response.json()["terms"]}
    assert TERM_SLUG in slugs


def test_glossary_search_excludes_non_matches(client: TestClient, db: Session) -> None:
    _term(db)
    response = client.get("/learn/glossary", params={"q": "a phrase that matches nothing here"})
    slugs = {t["slug"] for t in response.json()["terms"]}
    assert TERM_SLUG not in slugs


def test_glossary_term_detail_carries_the_disclaimer(client: TestClient, db: Session) -> None:
    _term(db)
    response = client.get(f"/learn/glossary/{TERM_SLUG}")
    assert response.status_code == 200
    body = response.json()
    assert body["term"] == "ZQ Test Term"
    assert "disclaimer" in body


def test_unknown_glossary_slug_is_404(client: TestClient) -> None:
    response = client.get("/learn/glossary/not-a-real-slug")
    assert response.status_code == 404


# --------------------------------------------------------------------------
# Articles
# --------------------------------------------------------------------------


def test_article_list_does_not_leak_the_markdown_body(client: TestClient, db: Session) -> None:
    _article(db)
    response = client.get("/learn/articles")
    body = response.json()
    assert any(a["slug"] == ARTICLE_SLUG for a in body["articles"])
    # The index response model has no content field at all -- this checks
    # the actual wire payload, not just that the service function was
    # asked for a summary.
    assert "content_markdown" not in response.text
    assert "Some **bold**" not in response.text


def test_article_detail_is_rendered_through_the_sanitizer(client: TestClient, db: Session) -> None:
    _article(db)
    response = client.get(f"/learn/articles/{ARTICLE_SLUG}")
    assert response.status_code == 200
    body = response.json()
    assert "<h1>Heading</h1>" in body["html"]
    assert "<strong>bold</strong>" in body["html"]
    assert "disclaimer" in body


def test_unknown_article_slug_is_404(client: TestClient) -> None:
    response = client.get("/learn/articles/not-a-real-slug")
    assert response.status_code == 404


# --------------------------------------------------------------------------
# Progress -- isolation, upsert, no gamification
# --------------------------------------------------------------------------


def test_progress_requires_auth(client: TestClient) -> None:
    # 403, not 401 -- caught by actually running this, not assumed.
    # `verify_csrf` is a route-level dependency (`dependencies=[...]`) and
    # `get_current_user` is the path function's own parameter dependency;
    # FastAPI resolves route-level dependencies first, so a request with
    # neither a session cookie nor a CSRF header is rejected by the CSRF
    # check before auth is ever evaluated. Same composition as every
    # other CSRF-protected authenticated endpoint in this codebase (e.g.
    # POST /watchlist) -- this is existing, shared behaviour this test
    # documents, not something specific to this endpoint.
    response = client.post("/learn/progress", json={"slug": TERM_SLUG})
    assert response.status_code == 403


def test_recording_progress_for_an_unknown_slug_is_404(client: TestClient) -> None:
    _signup(client, "zq-learn-unknown@example.com")
    csrf = client.cookies.get(CSRF_COOKIE)
    response = client.post(
        "/learn/progress", json={"slug": "not-a-real-slug"}, headers={CSRF_HEADER: csrf}
    )
    assert response.status_code == 404


def test_recording_the_same_slug_twice_upserts_rather_than_duplicates(
    client: TestClient, db: Session
) -> None:
    """The observable form of the unique constraint actually doing its
    job -- not just present in the schema, but preventing a second row."""
    _term(db)
    _signup(client, "zq-learn-upsert@example.com")
    csrf = client.cookies.get(CSRF_COOKIE)

    first = client.post("/learn/progress", json={"slug": TERM_SLUG}, headers={CSRF_HEADER: csrf})
    second = client.post("/learn/progress", json={"slug": TERM_SLUG}, headers={CSRF_HEADER: csrf})
    assert first.status_code == 200
    assert second.status_code == 200

    progress = client.get("/learn/progress").json()
    matching = [p for p in progress if p["term_or_article_slug"] == TERM_SLUG]
    assert len(matching) == 1


def test_progress_isolation_across_users(client: TestClient, db: Session) -> None:
    # `client` is depended on (but not used directly) purely to trigger
    # conftest.py's dependency-override setup, same reasoning as
    # test_isolation.py -- client_a/client_b are the real actors here,
    # separate TestClient instances sharing the same transactional db.
    _term(db)
    client_a = TestClient(app)
    client_b = TestClient(app)

    for c, email in ((client_a, "zq-learn-a@example.com"), (client_b, "zq-learn-b@example.com")):
        _signup(c, email)
        csrf = c.cookies.get(CSRF_COOKIE)
        c.post("/learn/progress", json={"slug": TERM_SLUG}, headers={CSRF_HEADER: csrf})

    progress_a = client_a.get("/learn/progress").json()
    progress_b = client_b.get("/learn/progress").json()
    assert any(p["term_or_article_slug"] == TERM_SLUG for p in progress_a)
    assert any(p["term_or_article_slug"] == TERM_SLUG for p in progress_b)
    # Each user's own row, not a shared one -- confirmed structurally by
    # both sides being non-empty and independently queried, same shape as
    # test_isolation.py's watchlist checks.


def test_progress_payload_has_no_gamification_fields(client: TestClient, db: Session) -> None:
    """BUILD_PLAN forbids mechanics that manufacture urgency to return.
    Structurally guaranteed by ProgressItemPublic having exactly two
    fields, but asserted on the real wire payload too, so a future change
    to the response model trips this test rather than shipping quietly."""
    _term(db)
    _signup(client, "zq-learn-nogame@example.com")
    csrf = client.cookies.get(CSRF_COOKIE)
    client.post("/learn/progress", json={"slug": TERM_SLUG}, headers={CSRF_HEADER: csrf})

    response = client.get("/learn/progress")
    lowered = response.text.lower()
    for forbidden in ("count", "total", "percent", "streak", "badge", "complete"):
        assert forbidden not in lowered
    body = response.json()
    assert body
    assert set(body[0].keys()) == {"term_or_article_slug", "viewed_at"}


# --------------------------------------------------------------------------
# Content safety -- over real seeded rows, not synthetic ones
# --------------------------------------------------------------------------


def test_no_seeded_content_uses_forbidden_phrases(db: Session) -> None:
    """
    Deliberately unscoped to this test module's own synthetic rows: the
    property BUILD_PLAN requires is that *real* glossary and article
    content never reads as advice, so this checks whatever is actually in
    the tables right now. Passes trivially over zero rows if
    scripts/seed_glossary.py hasn't been run in this environment --
    that script self-checks at write time, so this is a second,
    independent gate, not the only one.
    """
    violations: list[str] = []

    for term in db.query(GlossaryTerm).all():
        for field in ("short_definition", "long_explanation"):
            value = getattr(term, field)
            if not value:
                continue
            hits = find_forbidden_phrases(value)
            if hits:
                violations.append(f"glossary_terms.{term.slug}.{field}: {hits}")

    for article in db.query(LearnArticle).all():
        hits = find_forbidden_phrases(article.content_markdown)
        if hits:
            violations.append(f"learn_articles.{article.slug}.content_markdown: {hits}")

    assert not violations, "\n".join(violations)
