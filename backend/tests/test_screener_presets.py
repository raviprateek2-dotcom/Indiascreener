"""Preset definitions -- pure function tests, no database needed. Every
preset must be a valid, parseable query through the same parse_query()
path a user-submitted query goes through (CLAUDE.md rule 3: presets get
no special trust or a different code path)."""

from __future__ import annotations

from app.services.screener.presets import PRESETS, PRESETS_BY_SLUG
from app.services.screener.query import parse_query


def test_every_preset_query_parses_cleanly() -> None:
    for preset in PRESETS:
        parse_query(preset.query)  # raises on any malformed preset


def test_presets_have_unique_slugs() -> None:
    slugs = [p.slug for p in PRESETS]
    assert len(slugs) == len(set(slugs))


def test_preset_count_is_within_build_plan_range() -> None:
    # BUILD_PLAN.md Prompt 4: "5-8 presets."
    assert 5 <= len(PRESETS) <= 8


def test_presets_by_slug_matches_presets_list() -> None:
    assert set(PRESETS_BY_SLUG) == {p.slug for p in PRESETS}
