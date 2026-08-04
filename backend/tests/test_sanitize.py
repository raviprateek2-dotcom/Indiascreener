"""Confirms a malicious markdown snippet is actually neutralized by the sanitizer."""

from __future__ import annotations

from app.services.sanitize import render_markdown_safe


def test_script_tag_is_stripped() -> None:
    malicious = "Hello <script>alert('xss')</script> world"
    rendered = render_markdown_safe(malicious)
    # bleach's strip=True removes the tag itself — the actual XSS vector —
    # but deliberately leaves the inner text as inert plain content rather
    # than deleting it outright. That's correct: text with no surrounding
    # <script> tag can't execute, so asserting it's gone entirely would be
    # testing a guarantee bleach was never designed to make. The tag
    # itself surviving is the real, security-relevant assertion.
    assert "<script>" not in rendered
    assert "</script>" not in rendered


def test_onerror_attribute_is_stripped() -> None:
    malicious = 'Look: <img src="x" onerror="alert(1)">'
    rendered = render_markdown_safe(malicious)
    assert "onerror" not in rendered


def test_javascript_href_is_stripped() -> None:
    malicious = "[click me](javascript:alert(1))"
    rendered = render_markdown_safe(malicious)
    assert "javascript:" not in rendered


def test_legitimate_markdown_still_renders() -> None:
    rendered = render_markdown_safe(
        "# Title\n\nSome **bold** text and a [link](https://example.com)."
    )
    assert "<h1>Title</h1>" in rendered
    assert "<strong>bold</strong>" in rendered
    assert 'href="https://example.com"' in rendered
