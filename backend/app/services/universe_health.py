"""
Universe Health & Single-Company Freshness Service
Computes real-time data integrity metrics across all 998 equities in PostgreSQL and Redis.

Freshness is *computed*, not hardcoded: the expected latest trading day is
derived from the current date every call, so the signal can never silently
freeze on a rollover (it previously pinned a literal TARGET_DATE = "2026-08-27").
Each vertical's staleness rule + tolerance lives in one FRESHNESS config.
"""

from __future__ import annotations

import datetime as dt
import time
from typing import Any

from sqlalchemy import text
from sqlalchemy.orm import Session

# Per-vertical freshness rules in one place. `stale_after_days` is a business-day
# tolerance on top of the expected date (absorbs the pre-ingest window and single
# NSE holidays, since there is no holiday calendar wired yet). Corporate actions
# are event-driven: absence is not staleness, so they are not freshness-gated.
FRESHNESS: dict[str, dict[str, Any]] = {
    "price": {"cadence": "daily", "stale_after_days": 1},
    "technicals": {"cadence": "daily", "stale_after_days": 1},
}


def _last_trading_day(today: dt.date | None = None) -> dt.date:
    """Most recent weekday (Mon-Fri) on or before `today`. No NSE holiday
    calendar yet -- same documented limitation as worker._is_business_day; the
    per-vertical stale_after_days tolerance absorbs a single holiday."""
    cursor = today or dt.date.today()
    while cursor.weekday() >= 5:  # 5=Sat, 6=Sun
        cursor -= dt.timedelta(days=1)
    return cursor


def _shift_business_days(day: dt.date, n: int) -> dt.date:
    """`day` moved back by `n` business days (weekends skipped)."""
    cursor = day
    while n > 0:
        cursor -= dt.timedelta(days=1)
        if cursor.weekday() < 5:
            n -= 1
    return cursor


def _parse_date(value: str) -> dt.date | None:
    try:
        return dt.date.fromisoformat(value)
    except (ValueError, TypeError):
        return None


def is_daily_vertical_stale(
    latest: str | None, vertical: str, today: dt.date | None = None
) -> bool:
    """True if a daily vertical's latest date is older than the expected
    trading day minus its tolerance. Missing (None/"NONE") counts as stale."""
    expected = _last_trading_day(today)
    tolerance = FRESHNESS.get(vertical, {}).get("stale_after_days", 0)
    floor = _shift_business_days(expected, tolerance)
    d = _parse_date(latest) if latest else None
    if d is None:
        return True
    return d < floor


def compute_universe_health(db: Session) -> dict[str, Any]:
    start = time.time()
    today = dt.date.today()
    expected_trading_day = _last_trading_day(today)
    target_date = expected_trading_day.isoformat()

    # 1. Total Universe Roster
    roster_sql = text("""
        SELECT c.symbol, c.name, c.sector, c.industry
        FROM core.companies c
        ORDER BY c.symbol;
    """)
    companies = db.execute(roster_sql).fetchall()
    total_companies = len(companies)

    # 2. Latest Price Per Company
    price_sql = text("""
        SELECT symbol, max(date) as max_date, count(*) as total_days
        FROM market_data.price_history
        GROUP BY symbol;
    """)
    price_map = {
        r.symbol: (str(r.max_date), r.total_days) for r in db.execute(price_sql).fetchall()
    }

    # 3. Latest Technicals Per Company
    tech_sql = text("""
        SELECT symbol, max(date) as max_date, count(*) as total_days
        FROM market_data.technical_indicators
        GROUP BY symbol;
    """)
    tech_map = {r.symbol: (str(r.max_date), r.total_days) for r in db.execute(tech_sql).fetchall()}

    # 4. Annual Financials Per Company
    annual_sql = text("""
        SELECT symbol, count(*) as total_fy, max(fiscal_year) as latest_fy
        FROM fundamentals.annual
        GROUP BY symbol;
    """)
    annual_map = {r.symbol: (r.total_fy, r.latest_fy) for r in db.execute(annual_sql).fetchall()}

    # 5. Quarterly Financials Per Company
    quarterly_sql = text("""
        SELECT symbol, count(*) as total_qtr, max(quarter) as latest_qtr
        FROM fundamentals.quarterly
        GROUP BY symbol;
    """)
    quarterly_map = {
        r.symbol: (r.total_qtr, r.latest_qtr) for r in db.execute(quarterly_sql).fetchall()
    }

    # 6. Shareholding Patterns Per Company
    sh_sql = text("""
        SELECT symbol, count(*) as total_sh, max(as_of_date) as latest_sh
        FROM fundamentals.shareholding_pattern
        GROUP BY symbol;
    """)
    sh_map = {r.symbol: (r.total_sh, str(r.latest_sh)) for r in db.execute(sh_sql).fetchall()}

    # 7. Corporate Actions Per Company
    corp_sql = text("""
        SELECT symbol, count(*) as total_corp
        FROM market_data.corporate_actions
        GROUP BY symbol;
    """)
    corp_map = {r.symbol: r.total_corp for r in db.execute(corp_sql).fetchall()}

    # 8. Single-by-single verification loop
    verified_count = 0
    issues_found: list[dict[str, Any]] = []
    companies_detail: list[dict[str, Any]] = []

    for c in companies:
        sym = c.symbol
        p_info = price_map.get(sym, ("NONE", 0))
        t_info = tech_map.get(sym, ("NONE", 0))
        a_info = annual_map.get(sym, (0, "NONE"))
        q_info = quarterly_map.get(sym, (0, "NONE"))
        s_info = sh_map.get(sym, (0, "NONE"))
        corp_cnt = corp_map.get(sym, 0)

        comp_issues: list[str] = []

        if is_daily_vertical_stale(p_info[0], "price", today):
            comp_issues.append(f"Price date is {p_info[0]} (expected {target_date})")

        if is_daily_vertical_stale(t_info[0], "technicals", today):
            comp_issues.append(f"Technicals date is {t_info[0]} (expected {target_date})")

        is_synced = len(comp_issues) == 0
        if is_synced:
            verified_count += 1

        record = {
            "symbol": sym,
            "name": c.name,
            "sector": c.sector,
            "industry": c.industry,
            "price_date": p_info[0],
            "price_history_days": p_info[1],
            "technicals_date": t_info[0],
            "technicals_days": t_info[1],
            "annual_periods": a_info[0],
            "latest_fy": a_info[1],
            "quarterly_periods": q_info[0],
            "latest_quarter": q_info[1],
            "shareholding_periods": s_info[0],
            "latest_shareholding": s_info[1],
            "corporate_actions": corp_cnt,
            "is_synced": is_synced,
            "issues": comp_issues,
        }

        if not is_synced:
            issues_found.append(record)

        companies_detail.append(record)

    elapsed = round(time.time() - start, 3)

    return {
        "target_date": target_date,
        "total_companies": total_companies,
        "verified_count": verified_count,
        "verified_pct": round(verified_count / total_companies * 100, 2) if total_companies else 0,
        "discrepancies_count": len(issues_found),
        "discrepant_symbols": [x["symbol"] for x in issues_found],
        "elapsed_seconds": elapsed,
        "companies": companies_detail,
    }
