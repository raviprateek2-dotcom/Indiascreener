"""
Home page / market discovery API -- BUILD_PLAN.md Prompt 6.

Public read, same posture as the screener and companies routers: nothing
here mutates state or exposes per-user data, and CLAUDE.md rule 5
(IndianAPI only from background jobs) holds by construction -- this
module reads already-ingested tables and the screener's Redis snapshot,
and never touches IndianApiClient.

Split into several endpoints rather than one home-page payload. The
sections have genuinely different refresh cadences and failure modes: the
heatmap comes from our own prices, Market Pulse from cached vendor
snapshots that can individually go stale, IPOs and commodities from
separate ingestion paths. One combined endpoint would make a single slow
or empty section degrade the whole page, and would stop the client from
rendering what it already has.
"""

from __future__ import annotations

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.api.deps import get_db
from app.core.disclaimers import SCREENING_DISCLAIMER
from app.services import market_pulse
from app.services.screener.snapshot import get_cached_snapshot

router = APIRouter(prefix="/market", tags=["market"])


@router.get("/heatmap")
def get_heatmap(db: Session = Depends(get_db)) -> dict:
    rows, refreshed_at = get_cached_snapshot(db)
    tiles = market_pulse.build_heatmap(rows)
    return {
        "tiles": tiles,
        "count": len(tiles),
        # How many tiles have a real day change, so the UI can say so
        # instead of leaving the reader to wonder about grey tiles.
        "priced": sum(1 for t in tiles if t["day_change_pct"] is not None),
        "snapshot_refreshed_at": refreshed_at,
        "disclaimer": SCREENING_DISCLAIMER,
    }


@router.get("/movers")
def get_movers(db: Session = Depends(get_db)) -> dict:
    rows, refreshed_at = get_cached_snapshot(db)
    movers = market_pulse.build_movers(rows)
    movers["snapshot_refreshed_at"] = refreshed_at
    movers["disclaimer"] = SCREENING_DISCLAIMER
    return movers


@router.get("/pulse")
def get_pulse(db: Session = Depends(get_db)) -> dict:
    pulse = market_pulse.build_market_pulse(db)
    pulse["disclaimer"] = SCREENING_DISCLAIMER
    return pulse


@router.get("/ipos")
def get_ipos(db: Session = Depends(get_db)) -> dict:
    ipos = market_pulse.build_ipos(db)
    ipos["disclaimer"] = SCREENING_DISCLAIMER
    return ipos


@router.get("/briefing")
def get_briefing(db: Session = Depends(get_db)) -> dict:
    briefing = market_pulse.build_briefing(db)
    briefing["disclaimer"] = SCREENING_DISCLAIMER
    return briefing


@router.get("/commodities")
def get_commodities(db: Session = Depends(get_db)) -> dict:
    return {
        "commodities": market_pulse.build_commodities(db),
        "disclaimer": SCREENING_DISCLAIMER,
    }
