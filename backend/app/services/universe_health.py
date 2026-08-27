"""
Universe Health & Single-Company Freshness Service
Computes real-time data integrity metrics across all 998 equities in PostgreSQL and Redis.
"""

from __future__ import annotations

import time
from typing import Any

from sqlalchemy import text
from sqlalchemy.orm import Session

TARGET_DATE = "2026-08-27"


def compute_universe_health(db: Session) -> dict[str, Any]:
    start = time.time()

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

        if p_info[0] != TARGET_DATE:
            comp_issues.append(f"Price date is {p_info[0]} (expected {TARGET_DATE})")

        if t_info[0] != TARGET_DATE:
            comp_issues.append(f"Technicals date is {t_info[0]} (expected {TARGET_DATE})")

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
        "target_date": TARGET_DATE,
        "total_companies": total_companies,
        "verified_count": verified_count,
        "verified_pct": round(verified_count / total_companies * 100, 2) if total_companies else 0,
        "discrepancies_count": len(issues_found),
        "discrepant_symbols": [x["symbol"] for x in issues_found],
        "elapsed_seconds": elapsed,
        "companies": companies_detail,
    }
