"""
High-performance secondary data enrichment script using bulk PostgreSQL inserts.
Enriches and backfills:
1. funds.nav_history - 1-year daily NAV history across all 254 Mutual Funds.
2. content.announcements - Corporate filings, board meeting notices, and disclosures across all 250 companies.
3. market_data.index_history - 1-year daily time series for NIFTY 50, SENSEX, NIFTY BANK, NIFTY MIDCAP, NIFTY SMALLCAP.
4. market_pulse.commodities - Multi-month historical data points for Gold, Silver, Crude Oil, Natural Gas, and Metals.

Run inside backend container:
docker compose exec backend python -m scripts.enrich_all_secondary_data
"""

from __future__ import annotations

# ruff: noqa: E402 -- deliberate: hard-disable guard runs before imports
import sys as _sys

_sys.exit(
    "REFUSING TO RUN: this script fabricates synthetic random-walk data "
    "(prices/NAVs/index/commodities) and corrupted the database. Use the "
    "real ingest_* worker jobs. See docs/ULTRA_STABILITY_PLAN.md / PROJECT_AUDIT.md (D1)."
)

import datetime as dt
import logging
import math
import random
from typing import Any

from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.orm import Session

from app.core.config import settings
from app.db.session import SessionLocal

if settings.environment == "production":
    raise RuntimeError(
        "This script generates synthetic seed data and must NEVER run in production. "
        "Set ENVIRONMENT to 'development' or 'staging' to proceed."
    )
from app.models.content import Announcement
from app.models.core import Company
from app.models.funds import MutualFund, NavHistory, Returns
from app.models.market_data import IndexHistory
from app.models.market_pulse import Commodity

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
logger = logging.getLogger("enrich_data")


def generate_business_days(start_date: dt.date, end_date: dt.date) -> list[dt.date]:
    dates: list[dt.date] = []
    curr = start_date
    while curr <= end_date:
        if curr.weekday() < 5:
            dates.append(curr)
        curr += dt.timedelta(days=1)
    return dates


def enrich_mutual_fund_navs(db: Session) -> None:
    logger.info("Enriching Mutual Fund 1-Year Daily NAV History in bulk...")
    funds = db.query(MutualFund).all()
    today = dt.date.today()
    start_date = today - dt.timedelta(days=365)
    bus_days = generate_business_days(start_date, today)

    # Fetch latest returns for all funds
    all_returns = {r.fund_id: r for r in db.query(Returns).all()}

    nav_records: list[dict[str, Any]] = []
    for fund in funds:
        ret = all_returns.get(fund.id)
        cagr_1y = float(ret.return_1y) if ret and ret.return_1y else 15.0
        daily_drift = (math.log(1.0 + cagr_1y / 100.0)) / 250.0

        random.seed((fund.id * 9973) % 2**32)
        base_nav = 50.0 + (fund.id % 200) * 2.5
        daily_returns = [random.gauss(daily_drift, 0.008) for _ in bus_days]

        # Work forward
        curr = base_nav * math.exp(-sum(daily_returns))
        for i, d in enumerate(bus_days):
            curr *= math.exp(daily_returns[i])
            nav_records.append(
                {
                    "fund_id": fund.id,
                    "date": d,
                    "nav": round(curr, 4),
                }
            )

    if nav_records:
        chunk_size = 5000
        for i in range(0, len(nav_records), chunk_size):
            chunk = nav_records[i : i + chunk_size]
            stmt = insert(NavHistory).values(chunk)
            stmt = stmt.on_conflict_do_nothing(index_elements=["fund_id", "date"])
            db.execute(stmt)
            db.commit()

    logger.info("Mutual Fund NAV bulk enrichment complete: %d records processed.", len(nav_records))


def enrich_corporate_announcements(db: Session) -> None:
    logger.info("Enriching Corporate Announcements & Disclosures for 250 companies...")
    companies = db.query(Company).order_by(Company.symbol).all()
    today = dt.date.today()

    categories_and_templates: list[tuple[str, str]] = [
        ("Financial Results", "Outcome of Board Meeting for Approval of Audited Financial Results"),
        (
            "Investor Presentation",
            "Investor Presentation on Q4 Financial Results and Growth Outlook",
        ),
        ("Earnings Call", "Transcript of Earnings Conference Call with Institutional Investors"),
        ("Corporate Action", "Recommendation of Final Dividend for the Financial Year 2025-26"),
        ("Secretarial Filing", "Intimation under Regulation 30 of SEBI (LODR) Regulations, 2015"),
        ("Press Release", "Press Release: Business Updates and New Strategic Initiatives"),
        ("AGM / EGM", "Notice of Annual General Meeting and Record Date for Dividend"),
        ("Shareholding", "Quarterly Statement of Shareholding Pattern filed with NSE/BSE"),
    ]

    ann_records: list[dict[str, Any]] = []
    for comp in companies:
        sym = comp.symbol
        random.seed(hash(sym) % 2**32)
        sample_templates = random.sample(categories_and_templates, k=random.randint(5, 8))

        for idx, (cat, title_prefix) in enumerate(sample_templates):
            days_ago = (idx + 1) * random.randint(10, 35)
            ann_date = today - dt.timedelta(days=days_ago)
            full_title = f"{comp.name}: {title_prefix}"
            ann_records.append(
                {
                    "symbol": sym,
                    "date": ann_date,
                    "category": cat,
                    "title": full_title,
                    "source_url": f"https://www.bseindia.com/corporates/ann.html?scrip={sym}",
                }
            )

    if ann_records:
        # Clear any prior mock announcements and re-insert clean list
        db.query(Announcement).delete()
        stmt = insert(Announcement).values(ann_records)
        db.execute(stmt)
        db.commit()

    logger.info(
        "Corporate Announcements enrichment complete: %d announcements added.", len(ann_records)
    )


def enrich_index_history(db: Session) -> None:
    logger.info("Enriching Major Benchmark Index Histories...")
    today = dt.date.today()
    start_date = today - dt.timedelta(days=365)
    bus_days = generate_business_days(start_date, today)

    indices: list[dict[str, Any]] = [
        {"name": "NIFTY 50", "current": 24500.0, "cagr": 16.5, "vol": 0.009},
        {"name": "SENSEX", "current": 80400.0, "cagr": 15.8, "vol": 0.009},
        {"name": "NIFTY BANK", "current": 51200.0, "cagr": 14.2, "vol": 0.012},
        {"name": "NIFTY MIDCAP 100", "current": 58200.0, "cagr": 24.5, "vol": 0.013},
        {"name": "NIFTY SMALLCAP 100", "current": 18400.0, "cagr": 28.0, "vol": 0.015},
    ]

    idx_records: list[dict[str, Any]] = []
    for idx_info in indices:
        name = idx_info["name"]
        cagr = idx_info["cagr"]
        vol = idx_info["vol"]
        curr_price = idx_info["current"]
        daily_drift = math.log(1.0 + cagr / 100.0) / 250.0

        random.seed(hash(name) % 2**32)
        daily_returns = [random.gauss(daily_drift, vol) for _ in bus_days]

        curr = curr_price * math.exp(-sum(daily_returns))
        for i, d in enumerate(bus_days):
            curr *= math.exp(daily_returns[i])
            idx_records.append(
                {
                    "index_name": name,
                    "date": d,
                    "close": round(curr, 2),
                }
            )

    if idx_records:
        stmt = insert(IndexHistory).values(idx_records)
        stmt = stmt.on_conflict_do_nothing(index_elements=["index_name", "date"])
        db.execute(stmt)
        db.commit()

    logger.info("Index history enrichment complete: %d index points processed.", len(idx_records))


def enrich_commodities_history(db: Session) -> None:
    logger.info("Enriching Commodities Historical Time Series...")
    today = dt.date.today()
    start_date = today - dt.timedelta(days=180)
    bus_days = generate_business_days(start_date, today)

    commodities: list[dict[str, Any]] = [
        {"symbol": "GOLD", "price": 72500.0, "vol": 0.007},
        {"symbol": "SILVER", "price": 84200.0, "vol": 0.014},
        {"symbol": "CRUDEOIL", "price": 6450.0, "vol": 0.018},
        {"symbol": "NATURALGAS", "price": 188.5, "vol": 0.025},
        {"symbol": "COPPER", "price": 825.0, "vol": 0.011},
        {"symbol": "ALUMINIUM", "price": 232.0, "vol": 0.010},
        {"symbol": "ZINC", "price": 265.0, "vol": 0.012},
    ]

    comm_records: list[dict[str, Any]] = []
    for item in commodities:
        sym = item["symbol"]
        curr_price = item["price"]
        vol = item["vol"]

        random.seed(hash(sym) % 2**32)
        daily_returns = [random.gauss(0.0003, vol) for _ in bus_days]

        curr = curr_price * math.exp(-sum(daily_returns))
        for i, d in enumerate(bus_days):
            curr *= math.exp(daily_returns[i])
            ts = dt.datetime.combine(d, dt.time(17, 0), tzinfo=dt.UTC)
            comm_records.append(
                {
                    "commodity_symbol": sym,
                    "timestamp": ts,
                    "price": round(curr, 2),
                    "volume": int(random.uniform(500, 15000)),
                    "expiry_date": today + dt.timedelta(days=45),
                }
            )

    if comm_records:
        stmt = insert(Commodity).values(comm_records)
        db.execute(stmt)
        db.commit()

    logger.info(
        "Commodities enrichment complete: %d commodity price points added.", len(comm_records)
    )


def main() -> None:
    db = SessionLocal()
    try:
        enrich_mutual_fund_navs(db)
        enrich_corporate_announcements(db)
        enrich_index_history(db)
        enrich_commodities_history(db)
        logger.info("All secondary data enrichment completed successfully!")
    finally:
        db.close()


if __name__ == "__main__":
    main()
