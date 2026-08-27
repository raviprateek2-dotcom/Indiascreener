"""
Comprehensive Single-Company Data Integrity & Freshness Auditor
Audits each and every company in the universe against 2026-08-27 data.
"""

from __future__ import annotations

import json
import time
from datetime import date
from typing import Any

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.db.session import SessionLocal
from app.models.core import Company
from app.models.fundamentals import Annual, Quarterly, ShareholdingPattern
from app.models.market_data import PriceHistory, TechnicalIndicators
from app.services.company_detail import build_company_detail

TARGET_DATE = date(2026, 8, 27)
TARGET_DATE_STR = "2026-08-27"


def run_full_universe_audit() -> dict[str, Any]:
    start_time = time.time()
    db: Session = SessionLocal()

    try:
        companies = db.scalars(select(Company).order_by(Company.symbol)).all()
        total_companies = len(companies)
        print("============================================================")
        print("STARTING FULL-UNIVERSE SINGLE-COMPANY DATA INTEGRITY AUDIT")
        print(f"Universe Size: {total_companies} Companies")
        print(f"Target EOD Date: {TARGET_DATE_STR}")
        print("============================================================\n")

        results: list[dict[str, Any]] = []

        perfect_count = 0
        missing_latest_price: list[str] = []
        missing_latest_technicals: list[str] = []
        missing_snapshot_as_of: list[str] = []
        missing_annuals: list[str] = []
        missing_quarterlies: list[str] = []
        missing_shareholding: list[str] = []
        detail_build_failures: list[dict[str, str]] = []

        for idx, comp in enumerate(companies, 1):
            sym = comp.symbol
            company_report: dict[str, Any] = {
                "symbol": sym,
                "name": comp.name,
                "sector": comp.sector,
                "industry": comp.industry,
                "issues": [],
            }

            # 1. Price check
            latest_price = db.scalar(
                select(PriceHistory)
                .where(PriceHistory.symbol == sym)
                .order_by(PriceHistory.date.desc())
                .limit(1)
            )
            if not latest_price or latest_price.date != TARGET_DATE:
                p_date = str(latest_price.date) if latest_price else "NONE"
                company_report["issues"].append(
                    f"Price date is {p_date} (expected {TARGET_DATE_STR})"
                )
                missing_latest_price.append(sym)
            else:
                company_report["latest_price"] = (
                    float(latest_price.close) if latest_price.close else None
                )
                company_report["price_date"] = str(latest_price.date)

            # 2. Technicals check
            latest_tech = db.scalar(
                select(TechnicalIndicators)
                .where(TechnicalIndicators.symbol == sym)
                .order_by(TechnicalIndicators.date.desc())
                .limit(1)
            )
            if not latest_tech or latest_tech.date != TARGET_DATE:
                t_date = str(latest_tech.date) if latest_tech else "NONE"
                company_report["issues"].append(
                    f"Technicals date is {t_date} (expected {TARGET_DATE_STR})"
                )
                missing_latest_technicals.append(sym)
            else:
                company_report["tech_date"] = str(latest_tech.date)
                company_report["rsi_14"] = float(latest_tech.rsi_14) if latest_tech.rsi_14 else None

            # 3. Fundamentals count
            ann_count = (
                db.scalar(select(func.count()).select_from(Annual).where(Annual.symbol == sym)) or 0
            )
            qtr_count = (
                db.scalar(
                    select(func.count()).select_from(Quarterly).where(Quarterly.symbol == sym)
                )
                or 0
            )
            sh_count = (
                db.scalar(
                    select(func.count())
                    .select_from(ShareholdingPattern)
                    .where(ShareholdingPattern.symbol == sym)
                )
                or 0
            )

            company_report["annual_periods"] = ann_count
            company_report["quarterly_periods"] = qtr_count
            company_report["shareholding_periods"] = sh_count

            if ann_count == 0:
                missing_annuals.append(sym)
            if qtr_count == 0:
                missing_quarterlies.append(sym)
            if sh_count == 0:
                missing_shareholding.append(sym)

            # 4. Service Detail Assembly Check
            try:
                detail = build_company_detail(db, sym)
                as_of = detail.get("snapshot", {}).get("as_of")
                company_report["snapshot_as_of"] = as_of
                company_report["cmp"] = detail.get("snapshot", {}).get("cmp")
                company_report["pe"] = detail.get("snapshot", {}).get("pe")
                company_report["market_cap"] = detail.get("snapshot", {}).get("market_cap")

                if as_of != TARGET_DATE_STR:
                    company_report["issues"].append(
                        f"Snapshot as_of is {as_of} (expected {TARGET_DATE_STR})"
                    )
                    missing_snapshot_as_of.append(sym)

            except Exception as e:
                company_report["issues"].append(f"build_company_detail failed: {str(e)}")
                detail_build_failures.append({"symbol": sym, "error": str(e)})

            if not company_report["issues"]:
                perfect_count += 1
                status_char = "✓"
            else:
                status_char = "✗"

            if idx % 100 == 0 or idx == total_companies:
                print(
                    f"[{idx:>4}/{total_companies}] Audited {sym:<12} -> {status_char} (Passed: {perfect_count}/{idx})"
                )

            results.append(company_report)

        elapsed = round(time.time() - start_time, 2)
        print("\n============================================================")
        print(f"AUDIT SUMMARY COMPLETED IN {elapsed}s")
        print("============================================================")
        print(f"Total Universe:                     {total_companies}")
        print(
            f"100% Fully Verified to {TARGET_DATE_STR}: {perfect_count} ({perfect_count/total_companies*100:.1f}%)"
        )
        print(f"Missing Price on {TARGET_DATE_STR}:       {len(missing_latest_price)}")
        print(f"Missing Technicals on {TARGET_DATE_STR}:  {len(missing_latest_technicals)}")
        print(f"Missing Snapshot as_of:             {len(missing_snapshot_as_of)}")
        print(f"Build Failures:                     {len(detail_build_failures)}")
        print(f"Missing Annuals:                    {len(missing_annuals)}")
        print(f"Missing Quarterlies:                {len(missing_quarterlies)}")
        print(f"Missing Shareholding:               {len(missing_shareholding)}")
        print("============================================================\n")

        summary = {
            "target_date": TARGET_DATE_STR,
            "total_companies": total_companies,
            "perfect_count": perfect_count,
            "perfect_pct": round(perfect_count / total_companies * 100, 2)
            if total_companies
            else 0,
            "missing_latest_price": missing_latest_price,
            "missing_latest_technicals": missing_latest_technicals,
            "missing_snapshot_as_of": missing_snapshot_as_of,
            "detail_build_failures": detail_build_failures,
            "missing_annuals": missing_annuals,
            "missing_quarterlies": missing_quarterlies,
            "missing_shareholding": missing_shareholding,
            "elapsed_seconds": elapsed,
        }

        # Save report to JSON file
        report_path = "/tmp/universe_audit_report.json"
        with open(report_path, "w") as f:
            json.dump({"summary": summary, "results": results}, f, indent=2)
        print(f"Full per-company audit details saved to {report_path}")

        return summary

    finally:
        db.close()


if __name__ == "__main__":
    run_full_universe_audit()
