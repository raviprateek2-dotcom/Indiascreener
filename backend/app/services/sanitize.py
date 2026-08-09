"""
Markdown-to-HTML rendering with sanitization. Required for the Learning
layer's `content.learn_articles.content_markdown` (Prompt 8 renders it;
this exists now so that rendering path is never raw markdown->HTML
without sanitization from the start — see docs/BUILD_PLAN.md Prompt 2's
security hardening section).

Renders markdown to HTML, then strips anything not on an explicit
allow-list — allow-list, not deny-list, same philosophy as the IndianAPI
field filtering in Prompt 3 (CLAUDE.md rule 2): unknown/new tags are
excluded by default rather than needing to be individually blocked.
"""

from __future__ import annotations

import bleach
import markdown as markdown_lib

_ALLOWED_TAGS = [
    "p",
    "br",
    "strong",
    "em",
    "b",
    "i",
    "ul",
    "ol",
    "li",
    "h1",
    "h2",
    "h3",
    "h4",
    "blockquote",
    "code",
    "pre",
    "a",
    "table",
    "thead",
    "tbody",
    "tr",
    "th",
    "td",
    "hr",
]

_ALLOWED_ATTRS = {
    "a": ["href", "title", "rel"],
}

_ALLOWED_PROTOCOLS = ["http", "https", "mailto"]


def render_markdown_safe(raw_markdown: str) -> str:
    html = markdown_lib.markdown(raw_markdown, extensions=["extra", "sane_lists"])
    cleaned: str = bleach.clean(
        html,
        tags=_ALLOWED_TAGS,
        attributes=_ALLOWED_ATTRS,
        protocols=_ALLOWED_PROTOCOLS,
        strip=True,
    )
    return cleaned


def sanitize_plain_text(raw: str) -> str:
    """For fields that are plain text, not markdown -- Prompt 17 Slice
    C's community screen names/descriptions. Different from
    render_markdown_safe above: this never renders markdown into HTML
    first, since a screen name shouldn't become a <strong> tag just
    because someone wrapped it in asterisks. Strips every tag
    (`tags=[]`, allow-list of nothing), so `<script>alert(1)</script>`
    becomes inert text, not executable markup, matching this slice's
    own verify bar."""
    cleaned: str = bleach.clean(raw, tags=[], attributes={}, strip=True)
    return cleaned
