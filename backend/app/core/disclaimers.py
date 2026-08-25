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

# BUILD_PLAN.md Prompt 10: capital gains figures need their own,
# tax-specific wording — SCREENING_DISCLAIMER above never mentions tax at
# all, and silently reusing it here would understate exactly the kind of
# nuance (indexation, grandfathering, your broker's own contract notes)
# a simple FIFO calculator can't account for. Shown wherever this app
# displays a gain/loss figure derived from the transaction ledger —
# holdings, XIRR, and the capital gains report alike.
SUPER_INVESTOR_DISCLAIMER = (
    "Holdings shown are based on publicly reported bulk/block deal "
    "disclosures and quarterly shareholding filings (>1% stake). This "
    "data is historical, may be outdated, and does not reflect real-time "
    "portfolio changes. IndiScreener does not verify the accuracy or "
    "completeness of this data — always cross-check against official "
    "BSE/NSE filings before making any investment decision."
)

# CLAUDE.md rule 4's second, stricter requirement: pages showing analyst
# views, forecasts, or target prices need this in addition to (not instead
# of) SCREENING_DISCLAIMER, since "informational tool" alone doesn't
# convey that these specific numbers are someone else's opinion, not
# IndiScreener's own analysis.
ANALYST_ESTIMATE_DISCLAIMER = (
    "Analyst ratings, price targets, and earnings forecasts shown here are "
    "third-party analyst estimates aggregated from broker research — not "
    "IndiScreener's own view and not investment advice. Estimates vary "
    "widely between analysts, are frequently revised, and have no "
    "guarantee of accuracy. Please do your own research or consult a "
    "SEBI-registered investment adviser before making investment decisions."
)

CAPITAL_GAINS_DISCLAIMER = (
    "Cost basis, XIRR, and capital gains figures on this page are "
    "computed from the transactions you entered, using FIFO (first-in, "
    "first-out) matching. This is informational only and is not tax "
    "advice — it does not account for indexation, grandfathering "
    "provisions, or other nuances of Indian capital gains tax rules. "
    "Verify against your own broker contract notes and consult a tax "
    "professional before filing."
)
