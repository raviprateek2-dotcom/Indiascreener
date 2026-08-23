"""
Home page / market discovery API -- Indiscreener Next-Gen Platform.

Public read endpoints:
- GET /market/indices: Benchmark and sectoral index performance, sparklines, advance/decline
- GET /market/breadth: Market health gauge (% stocks > 20/50/200 DMA, advance/decline ratio)
- GET /market/heatmap: 500-stock heatmap with index and sector filters
- GET /market/movers: Top gainers/losers with Cap-Tier badging and filter tabs
- GET /market/pulse: Cached vendor snapshots (trending, shockers, 52W high/lows)
- GET /market/ipos: Upcoming, current, and listed IPOs
- GET /market/briefing: Market and company news briefing
- GET /market/commodities: Precious metals, energy, and agri commodities
"""

from __future__ import annotations

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.api.deps import get_db
from app.core.disclaimers import SCREENING_DISCLAIMER
from app.services import market_pulse, sector_rotation, technical_scanner
from app.services.screener.snapshot import get_cached_snapshot

router = APIRouter(prefix="/market", tags=["market"])


@router.get("/indices")
def get_market_indices(db: Session = Depends(get_db)) -> dict:
    rows, refreshed_at = get_cached_snapshot(db)
    result = market_pulse.build_market_indices(db, rows)
    result["snapshot_refreshed_at"] = refreshed_at
    result["disclaimer"] = SCREENING_DISCLAIMER
    return result


@router.get("/breadth")
def get_market_breadth(db: Session = Depends(get_db)) -> dict:
    rows, refreshed_at = get_cached_snapshot(db)
    breadth = market_pulse.build_market_breadth(rows)
    breadth["snapshot_refreshed_at"] = refreshed_at
    breadth["disclaimer"] = SCREENING_DISCLAIMER
    return breadth


@router.get("/sectors/matrix")
def get_sector_matrix(db: Session = Depends(get_db)) -> dict:
    """
    10-Sector Multi-Horizon Performance & Alpha Matrix vs Nifty 500.
    """
    data = sector_rotation.build_sector_matrix(db)
    data["disclaimer"] = SCREENING_DISCLAIMER
    return data


@router.get("/institutional-flows")
def get_institutional_flows(db: Session = Depends(get_db)) -> dict:
    """
    FII & DII Ownership Trends across trailing 4 quarters.
    """
    data = sector_rotation.build_institutional_ownership_trends(db)
    data["disclaimer"] = SCREENING_DISCLAIMER
    return data


@router.get("/technical-signals")
def get_technical_signals(db: Session = Depends(get_db)) -> dict:
    """
    Quantitative breakout signals: Golden Cross, 52W High Breakouts, Bollinger Squeeze, RSI/MACD.
    """
    signals = technical_scanner.scan_technical_signals(db)
    signals["disclaimer"] = SCREENING_DISCLAIMER
    return signals


@router.get("/heatmap")
def get_heatmap(
    index: str | None = Query(
        default=None,
        description="Index filter e.g. NIFTY50, NIFTYMIDCAP150, NIFTY_BANK",
    ),
    sector: str | None = Query(default=None, description="Sector filter"),
    db: Session = Depends(get_db),
) -> dict:
    rows, refreshed_at = get_cached_snapshot(db)
    tiles = market_pulse.build_heatmap(rows, index_filter=index, sector_filter=sector)
    return {
        "tiles": tiles,
        "count": len(tiles),
        "priced": sum(1 for t in tiles if t["day_change_pct"] is not None),
        "index_filter": index or "all",
        "sector_filter": sector or "all",
        "snapshot_refreshed_at": refreshed_at,
        "disclaimer": SCREENING_DISCLAIMER,
    }


@router.get("/movers")
def get_movers(
    cap_tier: str | None = Query(
        default=None,
        description="Cap tier filter: large, mid, small, all",
    ),
    limit: int = Query(default=10, ge=1, le=50),
    db: Session = Depends(get_db),
) -> dict:
    rows, refreshed_at = get_cached_snapshot(db)
    movers = market_pulse.build_movers(rows, cap_tier=cap_tier, limit=limit)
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
    commodities = market_pulse.build_commodities(db)
    commodities["disclaimer"] = SCREENING_DISCLAIMER
    return commodities


@router.get("/deals")
def get_bulk_block_deals(
    limit: int = Query(default=50, ge=1, le=100),
    db: Session = Depends(get_db),
) -> dict:
    from app.services import bulk_block_deals

    deals_data = bulk_block_deals.build_bulk_block_deals(db, limit=limit)
    deals_data["disclaimer"] = SCREENING_DISCLAIMER
    return deals_data


@router.get("/super-investors")
def get_super_investors() -> dict:
    from app.services import super_investors

    data = super_investors.get_super_investors_list()
    data["disclaimer"] = SCREENING_DISCLAIMER
    return data


@router.get("/super-investors/{slug}")
def get_super_investor_detail(slug: str) -> dict:
    from fastapi import HTTPException

    from app.services import super_investors

    data = super_investors.get_super_investor_detail(slug)
    if not data:
        raise HTTPException(status_code=404, detail="Super-investor not found")
    data["disclaimer"] = SCREENING_DISCLAIMER
    return data


@router.get("/corporate-actions")
def get_market_corporate_actions(
    days_ahead: int = Query(default=45, ge=1, le=180),
    days_past: int = Query(default=90, ge=1, le=365),
    limit: int = Query(default=100, ge=1, le=1000),
    db: Session = Depends(get_db),
) -> dict:
    from app.services import corporate_actions_calendar

    data = corporate_actions_calendar.get_market_corporate_actions(
        db,
        days_ahead=days_ahead,
        days_past=days_past,
        limit=limit,
    )
    data["disclaimer"] = SCREENING_DISCLAIMER
    return data
