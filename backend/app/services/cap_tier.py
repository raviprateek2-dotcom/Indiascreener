"""
Market-cap tier classification — shared by the screener snapshot
(app/services/screener/snapshot.py) and the company detail page
(app/services/company_detail.py) so a company's "Large/Mid/Small Cap"
badge means the same thing everywhere in the product (Design
Constitution: same meaning, same language).

Prefers real NSE index membership (NIFTY50/NEXT50/100 = Large,
NIFTYMIDCAP150 = Mid, NIFTYSMALLCAP250 = Small) over a numeric market-cap
threshold, since index membership is the actual real-world classification
and doesn't drift as thresholds age. The numeric fallback only fires for
a company with no membership row in any of those three indices.
"""

from __future__ import annotations

LARGE_CAP_INDICES = {"NIFTY50", "NIFTYNEXT50", "NIFTY100"}
MID_CAP_INDEX = "NIFTYMIDCAP150"
SMALL_CAP_INDEX = "NIFTYSMALLCAP250"

# Fallback thresholds in INR crore -- market_cap on both callers' snapshot
# rows is stored/returned in crore, never raw rupees.
LARGE_CAP_CRORE_MIN = 50_000
MID_CAP_CRORE_MIN = 15_000


def classify_cap_tier(index_names: list[str], market_cap_crore: float | None) -> str:
    if LARGE_CAP_INDICES.intersection(index_names):
        return "Large Cap"
    if MID_CAP_INDEX in index_names:
        return "Mid Cap"
    if SMALL_CAP_INDEX in index_names:
        return "Small Cap"

    mcap = market_cap_crore or 0
    if mcap >= LARGE_CAP_CRORE_MIN:
        return "Large Cap"
    if mcap >= MID_CAP_CRORE_MIN:
        return "Mid Cap"
    return "Small Cap"
