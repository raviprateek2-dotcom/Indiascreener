"""
High-Performance Single-Company Full Universe Verification & Audit Engine
Executes complete set-based and per-company checks in seconds.
"""

from __future__ import annotations

import time
from typing import Any

from sqlalchemy import text
from sqlalchemy.orm import Session

from app.db.session import SessionLocal

TARGET_DATE = "2026-08-27"


def audit_universe() -> dict[str, Any]:
    start = time.time()
    db: Session = SessionLocal()

    try:
        # 1. Total Universe Roster
        roster_sql = text("""
            SELECT c.symbol, c.name, c.sector, c.industry
            FROM core.companies c
            ORDER BY c.symbol;
        """)
        companies = db.execute(roster_sql).fetchall()
        total_companies = len(companies)
        print("\n============================================================", flush=True)
        print("THE SCREENER 2.0 — FULL UNIVERSE SINGLE-COMPANY DATA AUDIT", flush=True)
        print(f"Target Sync Date: {TARGET_DATE}", flush=True)
        print(f"Total Companies in Reference Universe: {total_companies}", flush=True)
        print("============================================================\n", flush=True)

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
        tech_map = {
            r.symbol: (str(r.max_date), r.total_days) for r in db.execute(tech_sql).fetchall()
        }

        # 4. Annual Financials Per Company
        annual_sql = text("""
            SELECT symbol, count(*) as total_fy, max(fiscal_year) as latest_fy
            FROM fundamentals.annual
            GROUP BY symbol;
        """)
        annual_map = {
            r.symbol: (r.total_fy, r.latest_fy) for r in db.execute(annual_sql).fetchall()
        }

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
        all_companies_detail: list[dict[str, Any]] = []

        for c in companies:
            sym = c.symbol
            p_info = price_map.get(sym, ("NONE", 0))
            t_info = tech_map.get(sym, ("NONE", 0))
            a_info = annual_map.get(sym, (0, "NONE"))
            q_info = quarterly_map.get(sym, (0, "NONE"))
            s_info = sh_map.get(sym, (0, "NONE"))
            corp_cnt = corp_map.get(sym, 0)

            comp_issues: list[str] = []

            # Check price date
            if p_info[0] != TARGET_DATE:
                comp_issues.append(f"Price date is {p_info[0]} (expected {TARGET_DATE})")

            # Check technical indicator date
            if t_info[0] != TARGET_DATE:
                comp_issues.append(f"Technicals date is {t_info[0]} (expected {TARGET_DATE})")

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
                "is_synced_to_target": len(comp_issues) == 0,
                "issues": comp_issues,
            }

            if not comp_issues:
                verified_count += 1
            else:
                issues_found.append(record)

            all_companies_detail.append(record)

        elapsed = round(time.time() - start, 3)

        print(f"AUDIT EXECUTION COMPLETED IN {elapsed}s", flush=True)
        print("------------------------------------------------------------", flush=True)
        print(f"Total Companies Audited:            {total_companies}", flush=True)
        print(
            f"100% Fully Synced to {TARGET_DATE}:  {verified_count} / {total_companies} ({verified_count/total_companies*100:.2f}%)",
            flush=True,
        )
        print(f"Companies with Sync Discrepancies:  {len(issues_found)}", flush=True)
        print("------------------------------------------------------------\n", flush=True)

        if issues_found:
            print("Discrepant Companies:", flush=True)
            for item in issues_found[:10]:
                print(f"  - {item['symbol']}: {', '.join(item['issues'])}", flush=True)
            if len(issues_found) > 10:
                print(f"  ... and {len(issues_found) - 10} more.", flush=True)
        else:
            print(
                ">>> VERIFICATION SUCCESSFUL: Every single company is 100% synced up to 2026-08-27! <<<",
                flush=True,
            )

        # Print sample verified companies across Market Caps and Sectors
        sample_symbols = [
            "RELIANCE",
            "TCS",
            "HDFCBANK",
            "INFY",
            "ITC",
            "TATAMOTORS",
            "ZOMATO",
            "SBIN",
            "BHARTIARTL",
            "ADANIENT",
        ]
        print("\nSpotlight Single-Company Verifications:", flush=True)
        for r in all_companies_detail:
            if r["symbol"] in sample_symbols:
                print(
                    f"  [{r['symbol']:<10}] {r['name'][:28]:<28} | Price Date: {r['price_date']} ({r['price_history_days']}d) | Tech: {r['technicals_date']} | FY: {r['latest_fy']} ({r['annual_periods']}y) | SH: {r['latest_shareholding']}",
                    flush=True,
                )

        return {
            "target_date": TARGET_DATE,
            "total_companies": total_companies,
            "verified_count": verified_count,
            "discrepancies_count": len(issues_found),
            "discrepant_symbols": [x["symbol"] for x in issues_found],
            "elapsed_seconds": elapsed,
        }

    finally:
        db.close()


if __name__ == "__main__":
    audit_universe()
