from __future__ import annotations

from app.db.session import SessionLocal
from app.models.content import IpoData
from app.models.core import Company
from app.models.fundamentals import Annual, Quarterly, ShareholdingPattern
from app.models.funds import MutualFund, NavHistory, Returns
from app.models.market_data import (
    CorporateAction,
    DividendRecord,
    PriceHistory,
    TechnicalIndicators,
    ValuationHistory,
)
from app.models.market_pulse import Commodity
from sqlalchemy import func


def audit_null_data():
    db = SessionLocal()
    print("=" * 70)
    print("      DEEP FORENSIC DATA GAP & NULL AUDIT ACROSS ALL SCHEMAS      ")
    print("=" * 70)

    total_companies = db.query(Company).count()
    print(f"\nTotal Registered Companies: {total_companies}")

    # 1. Check core.companies field nulls
    print("\n--- 1. core.companies Null Value Scan ---")
    company_fields = [
        "name",
        "sector",
        "industry",
        "isin",
        "bse_code",
        "nse_code",
        "is_active",
        "listing_date",
    ]
    for f in company_fields:
        if hasattr(Company, f):
            col = getattr(Company, f)
            null_count = db.query(func.count(Company.symbol)).filter(col.is_(None)).scalar()
            pct = (null_count / total_companies) * 100
            print(f"  - Company.{f:16}: {null_count:4} nulls ({pct:5.1f}%)")

    # 2. Check companies without certain data sets
    print("\n--- 2. Per-Company Dataset Coverage Gaps ---")
    companies_with_prices = set(r[0] for r in db.query(PriceHistory.symbol).distinct().all())
    companies_with_annual = set(r[0] for r in db.query(Annual.symbol).distinct().all())
    companies_with_quarterly = set(r[0] for r in db.query(Quarterly.symbol).distinct().all())
    companies_with_shareholding = set(
        r[0] for r in db.query(ShareholdingPattern.symbol).distinct().all()
    )
    companies_with_corp_actions = set(
        r[0] for r in db.query(CorporateAction.symbol).distinct().all()
    )
    companies_with_dividends = set(r[0] for r in db.query(DividendRecord.symbol).distinct().all())
    companies_with_technicals = set(
        r[0] for r in db.query(TechnicalIndicators.symbol).distinct().all()
    )
    companies_with_valuation = set(r[0] for r in db.query(ValuationHistory.symbol).distinct().all())
    all_symbols = set(r[0] for r in db.query(Company.symbol).all())

    print(f"  - Missing Price History:       {len(all_symbols - companies_with_prices)} companies")
    print(f"  - Missing Annual Financials:   {len(all_symbols - companies_with_annual)} companies")
    print(
        f"  - Missing Quarterly Financials:{len(all_symbols - companies_with_quarterly)} companies"
    )
    print(
        f"  - Missing Shareholding:        {len(all_symbols - companies_with_shareholding)} companies"
    )
    print(
        f"  - Missing Technical Indicators:{len(all_symbols - companies_with_technicals)} companies"
    )
    print(
        f"  - Missing Valuation History:   {len(all_symbols - companies_with_valuation)} companies"
    )
    print(
        f"  - Missing Corporate Actions:   {len(all_symbols - companies_with_corp_actions)} companies (e.g. no splits/bonuses on record)"
    )
    print(
        f"  - Missing Dividend Records:    {len(all_symbols - companies_with_dividends)} companies (e.g. zero/no dividends on record)"
    )

    # 3. Check fundamentals.annual column nulls
    print(
        f"\n--- 3. fundamentals.annual Null Column Scan (Total Rows: {db.query(Annual).count()}) ---"
    )
    annual_cols = [
        "revenue",
        "net_profit",
        "operating_profit",
        "ebit",
        "total_assets",
        "total_equity",
        "total_debt",
        "cash_and_equivalents",
        "eps",
        "dps",
        "free_cash_flow",
        "operating_cash_flow",
        "capex",
        "roe",
        "roce",
        "debt_to_equity",
        "opm",
        "npm",
    ]
    total_annual = db.query(Annual).count()
    for col_name in annual_cols:
        if hasattr(Annual, col_name):
            col = getattr(Annual, col_name)
            null_count = db.query(func.count(Annual.id)).filter(col.is_(None)).scalar()
            pct = (null_count / total_annual) * 100 if total_annual else 0
            print(f"  - Annual.{col_name:22}: {null_count:5} nulls ({pct:5.1f}%)")

    # 4. Check fundamentals.quarterly column nulls
    print(
        f"\n--- 4. fundamentals.quarterly Null Column Scan (Total Rows: {db.query(Quarterly).count()}) ---"
    )
    quarterly_cols = ["revenue", "net_profit", "operating_profit", "eps", "opm", "npm"]
    total_quarterly = db.query(Quarterly).count()
    for col_name in quarterly_cols:
        if hasattr(Quarterly, col_name):
            col = getattr(Quarterly, col_name)
            null_count = db.query(func.count(Quarterly.id)).filter(col.is_(None)).scalar()
            pct = (null_count / total_quarterly) * 100 if total_quarterly else 0
            print(f"  - Quarterly.{col_name:20}: {null_count:5} nulls ({pct:5.1f}%)")

    # 5. Check market_data.technical_indicators column nulls
    print(
        f"\n--- 5. market_data.technical_indicators Null Column Scan (Total Rows: {db.query(TechnicalIndicators).count()}) ---"
    )
    tech_cols = [
        "rsi_14",
        "macd",
        "macd_signal",
        "macd_hist",
        "sma_20",
        "sma_50",
        "sma_200",
        "ema_20",
        "ema_50",
        "ema_200",
        "bb_upper",
        "bb_lower",
    ]
    total_tech = db.query(TechnicalIndicators).count()
    for col_name in tech_cols:
        if hasattr(TechnicalIndicators, col_name):
            col = getattr(TechnicalIndicators, col_name)
            null_count = db.query(func.count(TechnicalIndicators.id)).filter(col.is_(None)).scalar()
            pct = (null_count / total_tech) * 100 if total_tech else 0
            print(f"  - Tech.{col_name:18}: {null_count:5} nulls ({pct:5.1f}%)")

    # 6. Check market_data.valuation_history column nulls
    print(
        f"\n--- 6. market_data.valuation_history Null Column Scan (Total Rows: {db.query(ValuationHistory).count()}) ---"
    )
    val_cols = ["market_cap", "pe", "pb", "ev_to_ebitda", "ps", "dividend_yield"]
    total_val = db.query(ValuationHistory).count()
    for col_name in val_cols:
        if hasattr(ValuationHistory, col_name):
            col = getattr(ValuationHistory, col_name)
            null_count = db.query(func.count(ValuationHistory.id)).filter(col.is_(None)).scalar()
            pct = (null_count / total_val) * 100 if total_val else 0
            print(f"  - Valuation.{col_name:18}: {null_count:5} nulls ({pct:5.1f}%)")

    # 7. Check Mutual Funds, Commodities, Content
    print("\n--- 7. Auxiliary Datasets Gap Scan ---")
    print(
        f"  - Mutual Funds without NAV History:  {db.query(MutualFund).filter(~MutualFund.id.in_(db.query(NavHistory.fund_id).distinct())).count()} funds"
    )
    print(
        f"  - Mutual Funds without Returns:      {db.query(MutualFund).filter(~MutualFund.id.in_(db.query(Returns.fund_id).distinct())).count()} funds"
    )
    print(
        f"  - Commodities with 0 price rows:     {db.query(Commodity.commodity_symbol).group_by(Commodity.commodity_symbol).having(func.count(Commodity.id) == 0).count()} commodities"
    )
    print(
        f"  - IPOs with missing price band:      {db.query(IpoData).filter(IpoData.price_band.is_(None)).count()} IPOs"
    )
    print(
        f"  - IPOs with unlinked stock symbol:   {db.query(IpoData).filter(IpoData.symbol.is_(None)).count()} IPOs"
    )

    db.close()


if __name__ == "__main__":
    audit_null_data()
