"""
Seed the 8 built-in fundamental screener presets (app/services/screener/
presets.py) into users.screens as is_preset=True rows with a fixed,
readable share_slug — so GET /screener/share/{slug} works identically
for a preset and a user-shared custom query, and GET /screener/presets
has real rows to list rather than presets living only in Python.

Idempotent: upserts by share_slug, safe to re-run after editing
presets.py (e.g. tuning a threshold) — existing rows are updated in
place rather than duplicated.

Every preset query is validated through parse_query() before being
written — the same safe-parsing path any user-submitted query goes
through (CLAUDE.md rule 3), not a shortcut for being "trusted" content.

Run: docker compose exec backend python scripts/seed_presets.py
"""

from __future__ import annotations

from app.db.session import SessionLocal
from app.models.users import Screen
from app.services.screener.presets import PRESETS
from app.services.screener.query import parse_query

db = SessionLocal()

for preset in PRESETS:
    parse_query(preset.query)  # raises if a preset query is ever malformed

    screen = (
        db.query(Screen)
        .filter(Screen.share_slug == preset.slug, Screen.is_preset.is_(True))
        .one_or_none()
    )
    if screen is None:
        screen = Screen(
            user_id=None,
            name=preset.name,
            type="fundamental",
            query_json=preset.query,
            is_preset=True,
            share_slug=preset.slug,
        )
        db.add(screen)
        print(f"  created preset: {preset.slug}")
    else:
        screen.name = preset.name
        screen.query_json = preset.query
        print(f"  updated preset: {preset.slug}")

db.commit()

count = db.query(Screen).filter(Screen.is_preset.is_(True)).count()
print(f"Seeded {len(PRESETS)} presets. Total is_preset rows in DB: {count}")
db.close()
