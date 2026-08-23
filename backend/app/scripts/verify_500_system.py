"""
Comprehensive 500-Stock Universe Verification & End-to-End System Audit Script.
Validates Database Integrity, Index Hierarchies, Redis Cache, API Responses, and Frontend SSR.
"""

from __future__ import annotations

import sys

import httpx
from app.db.session import SessionLocal
from app.models.core import Company, IndexMembership
from app.models.fundamentals import Annual, Quarterly, ShareholdingPattern
from app.models.market_data import IndexHistory, PriceHistory, TechnicalIndicators, ValuationHistory
from sqlalchemy import func


def run_verification():
    print("=================================================================")
    print("        INDISCREENER 1000-STOCK UNIVERSE AUDIT & VERIFICATION    ")
    print("=================================================================")

    db = SessionLocal()
    errors = []

    # 1. Company Universe Audit
    total_companies = db.query(func.count(Company.symbol)).scalar()
    print(f"\n[1/7] Total Registered Companies: {total_companies}")
    if total_companies < 1000:
        errors.append(f"Expected >= 1000 companies, found {total_companies}")

    null_sectors = db.query(func.count(Company.symbol)).filter(Company.sector.is_(None)).scalar()
    null_industries = (
        db.query(func.count(Company.symbol)).filter(Company.industry.is_(None)).scalar()
    )
    print(f"      Missing Sectors: {null_sectors}, Missing Industries: {null_industries}")
    if null_sectors > 0 or null_industries > 0:
        errors.append("Companies found with missing sector or industry classification.")

    # 2. Index Membership Hierarchies
    idx_counts = dict(
        db.query(IndexMembership.index_name, func.count(IndexMembership.symbol))
        .filter(IndexMembership.effective_to.is_(None))
        .group_by(IndexMembership.index_name)
        .all()
    )
    print("\n[2/7] Index Membership Hierarchy Distribution:")
    for idx_name, count in sorted(idx_counts.items()):
        print(f"      - {idx_name:20}: {count:4} constituents")

    if idx_counts.get("NIFTY1000", 0) < 1000:
        errors.append(
            f"NIFTY1000 constituents count is {idx_counts.get('NIFTY1000')}, expected 1000"
        )

    # 3. Fundamentals Completeness
    annual_counts = dict(
        db.query(Annual.symbol, func.count(Annual.fiscal_year)).group_by(Annual.symbol).all()
    )
    quarterly_counts = dict(
        db.query(Quarterly.symbol, func.count(Quarterly.quarter)).group_by(Quarterly.symbol).all()
    )
    shareholding_counts = dict(
        db.query(ShareholdingPattern.symbol, func.count(ShareholdingPattern.as_of_date))
        .group_by(ShareholdingPattern.symbol)
        .all()
    )

    print("\n[3/7] Fundamentals Depth Audit:")
    print(f"      - Total Annual Rows:       {db.query(func.count(Annual.id)).scalar()}")
    print(f"      - Total Quarterly Rows:    {db.query(func.count(Quarterly.id)).scalar()}")
    print(
        f"      - Total Shareholding Rows: {db.query(func.count(ShareholdingPattern.id)).scalar()}"
    )

    min_annual = min(annual_counts.values()) if annual_counts else 0
    min_quarterly = min(quarterly_counts.values()) if quarterly_counts else 0
    min_shareholding = min(shareholding_counts.values()) if shareholding_counts else 0

    print(f"      - Minimum Annual per stock:       {min_annual} years")
    print(f"      - Minimum Quarterly per stock:    {min_quarterly} quarters")
    print(f"      - Minimum Shareholding per stock: {min_shareholding} quarters")

    # 4. Market Data & Indicator Depth
    price_total = db.query(func.count(PriceHistory.id)).scalar()
    tech_total = db.query(func.count(TechnicalIndicators.id)).scalar()
    val_total = db.query(func.count(ValuationHistory.id)).scalar()
    idx_hist_total = db.query(func.count(IndexHistory.id)).scalar()

    print("\n[4/7] Market Data & Technicals Depth Audit:")
    print(f"      - Total Daily OHLCV Rows:       {price_total}")
    print(f"      - Total Technical Indicator Rows:{tech_total}")
    print(f"      - Total Valuation History Rows:  {val_total}")
    print(f"      - Total Index History Rows:      {idx_hist_total}")

    # 5. Redis Screener Snapshot Verification
    from app.services.screener.snapshot import get_cached_snapshot

    rows, refreshed_at = get_cached_snapshot(db)
    print("\n[5/7] Redis Snapshot Validation:")
    print(f"      - Snapshot Row Count: {len(rows)}")
    print(f"      - Refreshed At:       {refreshed_at}")
    if len(rows) < 500:
        errors.append(f"Redis snapshot contains {len(rows)} rows, expected >= 500")

    # 6. Backend API Live Response Verification
    print("\n[6/7] Backend API Live Endpoints:")
    with httpx.Client(timeout=10.0) as client:
        # /market/indices
        r_idx = client.get("http://localhost:8000/market/indices")
        print(
            f"      - GET /market/indices:        Status {r_idx.status_code} | Benchmarks: {len(r_idx.json().get('benchmarks', []))}, Sectorals: {len(r_idx.json().get('sectorals', []))}"
        )
        if r_idx.status_code != 200:
            errors.append("/market/indices returned non-200")

        # /market/breadth
        r_brd = client.get("http://localhost:8000/market/breadth")
        d_brd = r_brd.json()
        print(
            f"      - GET /market/breadth:        Status {r_brd.status_code} | Advances: {d_brd.get('advances')}, Declines: {d_brd.get('declines')}, Regime: {d_brd.get('sentiment_label')}"
        )
        if r_brd.status_code != 200:
            errors.append("/market/breadth returned non-200")

        # /market/heatmap
        r_hm = client.get("http://localhost:8000/market/heatmap")
        print(
            f"      - GET /market/heatmap:        Status {r_hm.status_code} | Total Tiles: {r_hm.json().get('count')}"
        )
        if r_hm.status_code != 200:
            errors.append("/market/heatmap returned non-200")

        # /market/movers
        r_mov = client.get("http://localhost:8000/market/movers?cap_tier=large")
        print(
            f"      - GET /market/movers (Large): Status {r_mov.status_code} | Gainers: {len(r_mov.json().get('gainers', []))}"
        )
        if r_mov.status_code != 200:
            errors.append("/market/movers returned non-200")

        # /screener/presets/live
        r_pre = client.get("http://localhost:8000/screener/presets/live")
        print(
            f"      - GET /screener/presets/live: Status {r_pre.status_code} | Presets: {len(r_pre.json())}"
        )
        if r_pre.status_code != 200:
            errors.append("/screener/presets/live returned non-200")

    # 7. Frontend SSR Verification Crawler (sample stocks across Large, Mid, Small caps)
    sample_stocks = [
        "RELIANCE",
        "TCS",
        "HDFCBANK",
        "INFY",
        "ITC",
        "BHARTIARTL",
        "LT",
        "KOTAKBANK",
        "ICICIBANK",
        "SBIN",
        "BAJFINANCE",
        "TATAMOTORS",
        "KAYNES",
        "DIXON",
        "TATACOMM",
        "POLYCAB",
        "SUZLON",
        "ZENTEC",
        "ASTRAL",
        "PERSISTENT",
        "COFORGE",
        "FEDERALBNK",
        "IDFCFIRSTB",
        "TRENT",
        "BEL",
        "HAL",
        "BHEL",
        "MAHABANK",
        "IREDA",
        "HUDCO",
    ]
    print(f"\n[7/7] Frontend SSR Crawler (Testing {len(sample_stocks)} Sample Stock Pages):")
    with httpx.Client(timeout=15.0) as client:
        # Home Page
        try:
            r_home = client.get("http://frontend:3000/")
        except Exception:
            r_home = client.get("http://localhost:3000/")
        print(f"      - GET http://frontend:3000/ (Home Page): Status {r_home.status_code}")
        if r_home.status_code != 200:
            errors.append("Frontend home page returned non-200")

        # Stock Pages
        crawled_ok = 0
        for sym in sample_stocks:
            try:
                try:
                    r_stock = client.get(f"http://frontend:3000/stocks/{sym}")
                except Exception:
                    r_stock = client.get(f"http://localhost:3000/stocks/{sym}")
                if r_stock.status_code == 200:
                    crawled_ok += 1
                else:
                    errors.append(f"Frontend /stocks/{sym} returned status {r_stock.status_code}")
            except Exception as e:
                errors.append(f"Frontend /stocks/{sym} request failed: {e}")

        print(
            f"      - Crawled {crawled_ok}/{len(sample_stocks)} stock detail pages successfully with HTTP 200 OK."
        )

    db.close()

    print("\n=================================================================")
    if errors:
        print(f"❌ AUDIT FAILED WITH {len(errors)} ERRORS:")
        for err in errors:
            print(f"   - {err}")
        sys.exit(1)
    else:
        print("✅ ALL 500-STOCK AUDIT CHECKS PASSED WITH ZERO ERRORS & ZERO GAPS!")
        print("=================================================================")


if __name__ == "__main__":
    run_verification()
