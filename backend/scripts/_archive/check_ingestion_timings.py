"""
Queries ops.job_runs and latest timestamps across all data tables
to provide a complete report of when each ingestion job happened.
"""

from __future__ import annotations

from app.db.session import SessionLocal
from app.models.content import Announcement, NewsArticle
from app.models.fundamentals import Annual, Quarterly, ShareholdingPattern
from app.models.funds import NavHistory
from app.models.market_data import PriceHistory, TechnicalIndicators, ValuationHistory
from app.models.market_pulse import Commodity, SnapshotCache
from app.models.ops import JobRun
from sqlalchemy import desc, func


def check_ingestion_timings():
    db = SessionLocal()
    print("=" * 75)
    print("           INDI-SCREENER INGESTION TIMINGS & RUN HISTORY          ")
    print("=" * 75)

    print("\n--- 1. Recent Job Runs from ops.job_runs ---")
    runs = db.query(JobRun).order_by(desc(JobRun.started_at)).limit(20).all()
    if not runs:
        print("  (No JobRun records logged yet in ops.job_runs)")
    else:
        print(
            f"  {'Job Type':<30} {'Status':<10} {'Started At (UTC/IST)':<24} {'Duration':<10} {'Succeeded/Failed'}"
        )
        print("  " + "-" * 85)
        for r in runs:
            duration_str = "-"
            if r.completed_at and r.started_at:
                dur_secs = (r.completed_at - r.started_at).total_seconds()
                duration_str = f"{dur_secs:.1f}s"
            started_str = r.started_at.strftime("%Y-%m-%d %H:%M:%S") if r.started_at else "-"
            print(
                f"  {r.job_type:<30} {r.status:<10} {started_str:<24} {duration_str:<10} {r.tickers_succeeded}/{r.tickers_failed}"
            )

    print("\n--- 2. Latest Ingestion Timestamps by Data Domain ---")

    # 1. Price History
    latest_price = db.query(func.max(PriceHistory.date)).scalar()
    price_count = db.query(PriceHistory).count()
    print(
        f"  - Price History (OHLCV):       Latest Date: {latest_price} (Total rows: {price_count:,})"
    )

    # 2. Technical Indicators
    latest_tech = db.query(func.max(TechnicalIndicators.date)).scalar()
    tech_count = db.query(TechnicalIndicators).count()
    print(
        f"  - Technical Indicators:        Latest Date: {latest_tech} (Total rows: {tech_count:,})"
    )

    # 3. Valuation History
    latest_val = db.query(func.max(ValuationHistory.date)).scalar()
    val_count = db.query(ValuationHistory).count()
    print(
        f"  - Valuation History (P/E, P/B): Latest Date: {latest_val} (Total rows: {val_count:,})"
    )

    # 4. Fundamentals Annual
    latest_annual_yr = db.query(func.max(Annual.fiscal_year)).scalar()
    annual_count = db.query(Annual).count()
    print(
        f"  - Annual Financials:           Latest FY:   {latest_annual_yr} (Total statements: {annual_count:,})"
    )

    # 5. Fundamentals Quarterly
    latest_qtr = db.query(Quarterly.quarter).order_by(desc(Quarterly.quarter)).first()
    qtr_count = db.query(Quarterly).count()
    qtr_str = latest_qtr[0] if latest_qtr else "-"
    print(
        f"  - Quarterly Results:           Latest Qtr:  {qtr_str} (Total statements: {qtr_count:,})"
    )

    # 6. Shareholding Patterns
    latest_shp = (
        db.query(ShareholdingPattern.as_of_date)
        .order_by(desc(ShareholdingPattern.as_of_date))
        .first()
    )
    shp_count = db.query(ShareholdingPattern).count()
    shp_str = str(latest_shp[0]) if latest_shp else "-"
    print(f"  - Shareholding Patterns:       Latest Date: {shp_str} (Total records: {shp_count:,})")

    # 7. Mutual Fund NAVs
    latest_nav = db.query(func.max(NavHistory.date)).scalar()
    nav_count = db.query(NavHistory).count()
    print(
        f"  - Mutual Fund NAVs:            Latest Date: {latest_nav} (Total records: {nav_count:,})"
    )

    # 8. News Articles
    latest_news = db.query(func.max(NewsArticle.published_at)).scalar()
    news_count = db.query(NewsArticle).count()
    print(
        f"  - News Articles:               Latest Published: {latest_news} (Total articles: {news_count:,})"
    )

    # 9. Corporate Announcements
    latest_ann = db.query(func.max(Announcement.date)).scalar()
    ann_count = db.query(Announcement).count()
    print(
        f"  - Announcements / Filings:     Latest Filing Date: {latest_ann} (Total filings: {ann_count:,})"
    )

    # 10. Commodities
    latest_comm = db.query(func.max(Commodity.timestamp)).scalar()
    comm_count = db.query(Commodity).count()
    print(
        f"  - Commodities (MCX/Gold/Oil):  Latest Timestamp: {latest_comm} (Total rows: {comm_count:,})"
    )

    # 11. Market Pulse / Snapshot Cache
    snapshots = db.query(SnapshotCache).all()
    print("\n--- 3. Market Pulse Snapshots Cache Timings ---")
    for s in snapshots:
        print(f"  - Snapshot [{s.type:<18}]: Last Refreshed At: {s.refreshed_at}")

    print("\n" + "=" * 75)
    db.close()


if __name__ == "__main__":
    check_ingestion_timings()
