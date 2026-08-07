"""
Seed the Learn articles -- BUILD_PLAN.md Prompt 8, Slice D / #27.

First article, "How screening works", reviewed by the user end to end in
chat before being written here -- docs/PROMPT8_PLAN.md is explicit that
originality can't be verified by the author, so that review was the
actual gate, not a formality, same discipline as the glossary batches.
Per the plan's own stated approach ("I'd write one, have you review it
end to end, then continue"), this file currently seeds one article; more
are added the same way, one at a time.

Every entry is checked against learning.FORBIDDEN_PHRASES before being
written, not just by the test suite afterward -- a bad row should fail
this script loudly rather than land in the database and wait for the
next test run to notice.

`content_markdown` never repeats the article's own `title` as a heading:
the Learn article page (frontend/src/app/learn/[slug]/page.tsx) renders
`title` as the page's own <h1>, so a "# How screening works" line inside
the body would be a second, redundant heading -- content here starts
directly from the body text, using ## for its own sections.

Idempotent: upserts by slug, safe to re-run after editing an entry's
wording.

Run: docker compose exec backend env PYTHONPATH=/app python scripts/seed_articles.py
"""

from __future__ import annotations

from app.db.session import SessionLocal
from app.models.content import LearnArticle
from app.services.learning import find_forbidden_phrases

ARTICLES: list[dict[str, str]] = [
    {
        "title": "How screening works",
        "slug": "how-screening-works",
        "category": "screener",
        "content_markdown": (
            "A screen narrows a list of companies down to the ones that match "
            "a set of numeric conditions you choose. On this app, the list "
            "you're narrowing is the Nifty 100, and the conditions are built "
            "from figures already tracked for each company: things like "
            "return on equity, price-to-earnings, debt relative to equity, "
            "moving averages, or how much of a company promoters hold.\n"
            "\n"
            "## What kinds of conditions are available\n"
            "\n"
            "Every condition compares one metric for a company against a "
            "value you set. The metrics come from four groups:\n"
            "\n"
            "- **Fundamental** metrics describe the underlying business from "
            "its latest reported annual results: revenue, net profit, EPS, "
            "return on equity (ROE), return on capital employed (ROCE), net "
            "margin, debt to equity, and a few others.\n"
            "- **Valuation** metrics relate a company's share price to its "
            "fundamentals: P/E, P/B, and market capitalisation.\n"
            "- **Technical** metrics describe recent price and momentum: the "
            "closing price, trading volume, 50- and 200-day moving averages, "
            "RSI, and MACD.\n"
            "- **Shareholding** metrics come from the most recently reported "
            "ownership pattern: how much of the company promoters, foreign "
            "institutional investors (FIIs), domestic institutional investors "
            "(DIIs), and the public hold, plus what share of promoter holding "
            "is pledged.\n"
            "\n"
            "Each metric on the screener carries an ⓘ next to its name "
            "— selecting it opens a short definition, and the full "
            "[glossary](/learn) covers every metric this screener uses in "
            "more depth.\n"
            "\n"
            "## Building a set of conditions\n"
            "\n"
            "A single condition names a metric, a comparison, and a value "
            "— for example, ROE greater than or equal to 15. The "
            "comparisons available are greater than, greater than or equal "
            "to, less than, less than or equal to, equal to, not equal to, "
            "and between two values.\n"
            "\n"
            "Conditions can be combined into a group two ways: an **AND** "
            "group matches a company only if every condition in it is true; "
            "an **OR** group matches a company if any one condition in it is "
            "true. Groups can be nested, so a screen can express something "
            'like "(ROE above 15 AND debt to equity below 0.5) OR market cap '
            'above ₹1,00,000 Cr."\n'
            "\n"
            "## When a company is missing data\n"
            "\n"
            "A metric that hasn't been reported or ingested for a company is "
            "recorded as missing, not zero. A missing metric never satisfies "
            "a condition — it's excluded from that condition's match, "
            "never treated as a default match, and never displayed as a "
            "fabricated zero.\n"
            "\n"
            "## Presets\n"
            "\n"
            "The screener includes built-in presets — named, pre-built "
            "combinations of conditions covering common combinations like "
            "profitability, leverage, or ownership concentration. Opening a "
            "preset loads its conditions into the rule builder exactly as "
            "written, where they can be viewed, adjusted, or combined with "
            "additional conditions before running.\n"
            "\n"
            "## Where the numbers come from\n"
            "\n"
            "Results are matched against a snapshot of each company's "
            "figures refreshed on a regular schedule, not fetched fresh on "
            "every screen. The results page states when that snapshot was "
            "last refreshed.\n"
            "\n"
            "## Saving and sharing a screen\n"
            "\n"
            "A set of conditions can be saved and shared as a link, which "
            "reopens the same rule builder with the same conditions loaded "
            "— reopening it re-runs the screen against the current "
            "snapshot. Results can also be exported as a CSV or spreadsheet "
            "file."
        ),
    },
]


def _check(entry: dict[str, str]) -> None:
    hits = find_forbidden_phrases(entry["content_markdown"])
    if hits:
        raise ValueError(
            f"{entry['slug']}.content_markdown contains forbidden phrase(s) {hits} -- "
            "content must stay strictly definitional (BUILD_PLAN.md Prompt 8)."
        )


db = SessionLocal()

for entry in ARTICLES:
    _check(entry)

    article = db.query(LearnArticle).filter(LearnArticle.slug == entry["slug"]).one_or_none()
    if article is None:
        article = LearnArticle(
            title=entry["title"],
            slug=entry["slug"],
            content_markdown=entry["content_markdown"],
            category=entry["category"],
        )
        db.add(article)
        print(f"  created: {entry['slug']}")
    else:
        article.title = entry["title"]
        article.content_markdown = entry["content_markdown"]
        article.category = entry["category"]
        print(f"  updated: {entry['slug']}")

db.commit()

count = db.query(LearnArticle).count()
print(f"Seeded {len(ARTICLES)} article(s). Total rows in content.learn_articles: {count}")
