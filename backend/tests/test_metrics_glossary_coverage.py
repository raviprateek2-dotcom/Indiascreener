"""
Prompt 8 Slice C -- the structural guarantee the contextual-definition
feature depends on: every entry in the screener's whitelisted METRICS
registry (app/services/screener/metrics.py) must have a matching
content.glossary_terms row, keyed by the same slug.

Deliberately unscoped to synthetic rows, same reasoning as
test_learn.py::test_no_seeded_content_uses_forbidden_phrases -- this
checks whatever is actually in the table right now, over the real
registry, because that's the property the frontend's <MetricLabel>
component depends on: it fetches GET /learn/glossary/{metric_key}
directly, so a metric with no matching glossary slug is a dead info
icon in production, not a test artifact.

Unlike the forbidden-phrases test, this one is NOT designed to pass
trivially on an empty table -- per docs/PROMPT8_PLAN.md's own framing,
"the test failing loudly with [N] missing terms is a useful worklist
rather than an error." If scripts/seed_glossary.py hasn't been run in a
given environment yet, this test is *supposed* to fail and say exactly
which slugs are missing.
"""

from __future__ import annotations

from sqlalchemy.orm import Session

from app.models.content import GlossaryTerm
from app.services.screener.metrics import METRICS


def test_every_metric_has_a_glossary_term(db: Session) -> None:
    seeded_slugs = {row.slug for row in db.query(GlossaryTerm.slug).all()}
    metric_keys = set(METRICS.keys())

    missing = sorted(metric_keys - seeded_slugs)
    assert not missing, (
        f"{len(missing)} METRICS entries have no matching glossary_terms "
        f"row (run scripts/seed_glossary.py, or write these entries if "
        f"they're newly added metrics): {missing}"
    )
