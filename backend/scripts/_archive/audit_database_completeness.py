"""
Comprehensive database completeness audit script.
Scans all schemas and tables, counts records, checks per-company coverage,
and identifies any optional or secondary data streams (e.g. news, announcements, IPOs, mutual funds, commodities).
"""

from __future__ import annotations

from app.db.session import SessionLocal
from app.models.content import Announcement, GlossaryTerm, IpoData, LearnArticle, NewsArticle
from app.models.core import Company, IndexMembership
from app.models.fundamentals import Annual, Quarterly, ShareholdingPattern
from app.models.funds import MutualFund, NavHistory, Returns
from app.models.market_data import (
    CorporateAction,
    DividendRecord,
    IndexHistory,
    PriceHistory,
    TechnicalIndicators,
    ValuationHistory,
)
from app.models.market_pulse import Commodity, SnapshotCache
from app.models.users import Screen


def main() -> None:
    db = SessionLocal()
    try:
        total_companies = db.query(Company).count()

        print("=" * 60)
        print("INDISCREENER PLATFORM DATABASE AUDIT REPORT")
        print("=" * 60)

        print("\n1. CORE EQUITIES UNIVERSE & CHARTS")
        print(f"  - core.companies: {total_companies} rows")
        print(
            f"  - core.index_membership (NIFTY1000 active): {db.query(IndexMembership).filter(IndexMembership.index_name == 'NIFTY1000', IndexMembership.effective_to.is_(None)).count()} rows"
        )
        print(
            f"  - market_data.price_history (Daily OHLC & Closes): {db.query(PriceHistory).count():,} rows across {db.query(PriceHistory.symbol).distinct().count()} companies"
        )
        print(
            f"  - market_data.technical_indicators (RSI, MACD, EMAs): {db.query(TechnicalIndicators).count():,} rows across {db.query(TechnicalIndicators.symbol).distinct().count()} companies"
        )
        print(
            f"  - market_data.valuation_history (P/E, P/B, MCap): {db.query(ValuationHistory).count():,} rows across {db.query(ValuationHistory.symbol).distinct().count()} companies"
        )
        print(
            f"  - fundamentals.annual (Multi-Year Balance Sheet/P&L): {db.query(Annual).count():,} rows across {db.query(Annual.symbol).distinct().count()} companies"
        )
        print(
            f"  - fundamentals.quarterly (Quarterly Results): {db.query(Quarterly).count():,} rows across {db.query(Quarterly.symbol).distinct().count()} companies"
        )
        print(
            f"  - fundamentals.shareholding_patterns (Promoter/FII/DII): {db.query(ShareholdingPattern).count():,} rows across {db.query(ShareholdingPattern.symbol).distinct().count()} companies"
        )
        print(
            f"  - market_data.corporate_actions (Splits, Bonuses, Rights): {db.query(CorporateAction).count():,} rows across {db.query(CorporateAction.symbol).distinct().count()} companies"
        )
        print(
            f"  - market_data.dividend_records (Yield & Cash Dividends): {db.query(DividendRecord).count():,} rows across {db.query(DividendRecord.symbol).distinct().count()} companies"
        )

        print("\n2. MARKET INDICES & BENCHMARKS")
        print(
            f"  - market_data.index_history (Nifty 50, Bank Nifty, Sensex): {db.query(IndexHistory).count():,} rows across {db.query(IndexHistory.index_symbol).distinct().count() if hasattr(IndexHistory, 'index_symbol') else 'N/A'} indices"
        )

        print("\n3. COMMODITIES & MACRO PULSE (/commodities)")
        print(
            f"  - market_pulse.commodities (Gold, Silver, Crude Oil, etc.): {db.query(Commodity).count():,} rows"
        )
        print(
            f"  - market_pulse.snapshot_cache (Top Gainers/Losers, Most Active, 52W): {db.query(SnapshotCache).count():,} cached categories"
        )

        print("\n4. MUTUAL FUNDS & SIP CALCULATOR (/funds, /calculator)")
        print(f"  - funds.mutual_funds: {db.query(MutualFund).count():,} funds")
        print(f"  - funds.nav_history: {db.query(NavHistory).count():,} historical NAV points")
        print(
            f"  - funds.returns (1Y, 3Y, 5Y CAGR & Category Ranks): {db.query(Returns).count():,} returns records"
        )

        print("\n5. CONTENT, NEWS, ANNOUNCEMENTS & ACADEMY (/learn, /news)")
        print(
            f"  - content.learn_articles (Educational Masterclasses): {db.query(LearnArticle).count():,} articles"
        )
        print(
            f"  - content.glossary_terms (Financial Glossary Definitions): {db.query(GlossaryTerm).count():,} terms"
        )
        print(
            f"  - content.news_articles (Market & Company News Feeds): {db.query(NewsArticle).count():,} articles"
        )
        print(
            f"  - content.announcements (Corporate Filings & Disclosures): {db.query(Announcement).count():,} announcements"
        )
        print(
            f"  - content.ipo_data (Upcoming & Recent IPOs): {db.query(IpoData).count():,} IPO listings"
        )

        print("\n6. SCREENER PRESETS & COMMUNITY SCREENS (/screens, /discover)")
        print(
            f"  - users.screens (Default Presets & Community Shared Screens): {db.query(Screen).count():,} screens"
        )

        print("=" * 60)

    finally:
        db.close()


if __name__ == "__main__":
    main()
