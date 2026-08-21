"""
Market-Wide Corporate Actions & Dividend Calendar Service.
Indiscreener Intelligence Engine.

Aggregates recent and upcoming:
- Dividends (Interim, Final, Special)
- Stock Splits / Sub-divisions
- Bonus Issues
- Rights Issues / Buybacks
"""

from __future__ import annotations

import datetime as dt
from typing import Any

from sqlalchemy.orm import Session

from app.models.core import Company
from app.models.market_data import CorporateAction, DividendRecord


def get_market_corporate_actions(
    db: Session,
    days_ahead: int = 45,
    days_past: int = 90,
    limit: int = 100,
) -> dict[str, Any]:
    """
    Returns upcoming and recent corporate actions across all tracked companies.
    """
    today = dt.date.today()
    start_date = today - dt.timedelta(days=days_past)
    end_date = today + dt.timedelta(days=days_ahead)

    # 1. Fetch corporate actions (splits, bonuses, dividends, rights)
    ca_rows = (
        db.query(CorporateAction, Company)
        .join(Company, CorporateAction.symbol == Company.symbol)
        .filter(
            CorporateAction.action_date >= start_date,
            CorporateAction.action_date <= end_date,
        )
        .order_by(CorporateAction.action_date.desc())
        .limit(limit)
        .all()
    )

    items: list[dict[str, Any]] = []
    seen_keys: set[str] = set()

    for ca, comp in ca_rows:
        key = f"{ca.symbol}_{ca.action_date}_{ca.type}"
        if key in seen_keys:
            continue
        seen_keys.add(key)

        is_upcoming = ca.action_date >= today
        days_diff = (ca.action_date - today).days

        items.append(
            {
                "id": f"ca_{ca.id}",
                "symbol": ca.symbol,
                "company_name": comp.name,
                "sector": comp.sector,
                "action_type": ca.type,
                "details": ca.ratio_or_amount or "Announced",
                "record_date": ca.action_date.isoformat(),
                "is_upcoming": is_upcoming,
                "days_until": days_diff if is_upcoming else None,
                "days_ago": abs(days_diff) if not is_upcoming else None,
            }
        )

    # 2. Fetch dividend records for additional precision on per-share cash dividend payouts
    div_rows = (
        db.query(DividendRecord, Company)
        .join(Company, DividendRecord.symbol == Company.symbol)
        .filter(
            DividendRecord.ex_date >= start_date,
            DividendRecord.ex_date <= end_date,
        )
        .order_by(DividendRecord.ex_date.desc())
        .limit(limit)
        .all()
    )

    for div, comp in div_rows:
        key = f"{div.symbol}_{div.ex_date}_Dividend"
        if key in seen_keys:
            continue
        seen_keys.add(key)

        is_upcoming = div.ex_date >= today
        days_diff = (div.ex_date - today).days
        div_type = div.dividend_type or "Dividend"
        amount_str = f"₹{float(div.amount_per_share):.2f} / share"

        items.append(
            {
                "id": f"div_{div.id}",
                "symbol": div.symbol,
                "company_name": comp.name,
                "sector": comp.sector,
                "action_type": div_type,
                "details": amount_str,
                "record_date": div.ex_date.isoformat(),
                "is_upcoming": is_upcoming,
                "days_until": days_diff if is_upcoming else None,
                "days_ago": abs(days_diff) if not is_upcoming else None,
            }
        )

    # Sort descending by record_date
    items.sort(key=lambda x: x["record_date"], reverse=True)

    upcoming_count = sum(1 for item in items if item["is_upcoming"])
    recent_count = len(items) - upcoming_count

    return {
        "corporate_actions": items[:limit],
        "summary": {
            "total_events": len(items),
            "upcoming_events": upcoming_count,
            "recent_events": recent_count,
        },
        "as_of": today.isoformat(),
    }
