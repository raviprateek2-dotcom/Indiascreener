"""
One-time backfill for the unescaped-HTML news content bug found live on
/company/INFY on 2026-08-07 (Prompt 8 follow-up).

app/services/indianapi/parsers.py::_clean_news_text now decodes HTML
entities and strips embedded tags at *parse* time, so every row ingested
by app.worker.ingest_stock_daily from now on is clean. But
_ingest_one_stock dedupes per-company news by source_url ("if url in
existing_urls: continue" -- worker.py around line 508), which means rows
already sitting in content.news_articles from before this fix will never
be re-ingested and will keep displaying the raw '&amp;' / '<span ...>'
artifact forever unless they're cleaned directly. This script does that
one-time cleanup; the parser fix alone is not sufficient.

Idempotent: running _clean_news_text on already-clean text is a no-op
(html.unescape leaves plain text unchanged, the tag regex matches
nothing), so this is safe to re-run.

Run: docker compose exec backend env PYTHONPATH=/app python scripts/backfill_news_text.py
(PYTHONPATH=/app is required for any plain `python scripts/*.py` invocation
in this project -- a bare script only gets its own directory on sys.path,
not the app root, so `import app...` fails without it. Same documented
gotcha as scripts/seed_presets.py; see PROJECT_STATUS.md.)
"""

from __future__ import annotations

from app.db.session import SessionLocal
from app.models.content import NewsArticle
from app.services.indianapi.parsers import _clean_news_text


def main() -> None:
    db = SessionLocal()
    try:
        rows = db.query(NewsArticle).all()
        changed = 0
        for row in rows:
            new_title = _clean_news_text(row.title)
            new_summary = _clean_news_text(row.summary)
            if new_title != row.title or new_summary != row.summary:
                row.title = new_title
                row.summary = new_summary
                changed += 1
        db.commit()
        print(f"Inspected {len(rows)} news_articles rows, cleaned {changed}.")
    finally:
        db.close()


if __name__ == "__main__":
    main()
