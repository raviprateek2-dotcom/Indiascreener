"""
CLAUDE.md rule 4: "Every screening/signal-showing page displays the
informational-only disclaimer." A single constant, imported everywhere a
screening or signal-bearing response is built, so the wording can never
drift between endpoints and no such endpoint can be added without at
least seeing this import.
"""

from __future__ import annotations

SCREENING_DISCLAIMER = (
    "IndiScreener is an informational and educational tool, not investment "
    "advice. Screening results are derived from third-party data and may "
    "contain errors, delays, or omissions. Nothing here is a recommendation "
    "to buy or sell any security — please do your own research or consult "
    "a SEBI-registered investment adviser before making investment decisions."
)
