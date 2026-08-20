"""
Per-endpoint allowlist exclusion tests — per BUILD_PLAN.md Prompt 3
Step 2: "Add a test per filtered endpoint asserting the internal model
has no path to any excluded field."

Fixtures below mirror the real response shapes captured in
docs/PROMPT3_DATA_DICTIONARY.md (field names, nesting), not guesses —
including the analyst-opinion fields that turned out to be nested rather
than only top-level (companyProfile.peerCompanyList[].overallRating,
stockDetailsReusableData.*).
"""

from __future__ import annotations

import json

from app.services.indianapi import parsers

EXCLUDED_STRINGS = [
    "futureExpiryDates",
    "futureOverviewData",
    "activeStockTrends",
    "overall_rating",
    "overallRating",
    "short_term_trend",
    "shortTermTrends",
    "long_term_trend",
    "longTermTrends",
    "Bearish",  # a real overallRating value seen live
]


def _assert_no_excluded_content(parsed: dict) -> None:
    dumped = json.dumps(parsed, default=str)
    for excluded in EXCLUDED_STRINGS:
        assert (
            excluded not in dumped
        ), f"excluded field/value '{excluded}' leaked into parsed output"


def test_parse_stock_extracts_analyst_and_core_fields() -> None:
    raw = {
        "companyName": "Reliance Industries",
        "industry": "Oil & Gas Operations",
        "companyProfile": {
            "companyDescription": "desc",
            "isInId": "INE002A01018",
            "exchangeCodeBse": "500325",
            "exchangeCodeNse": "RELIANCE",
            "peerCompanyList": [{"companyName": "ONGC", "overallRating": "Bearish"}],
        },
        "currentPrice": {"BSE": "1307.30", "NSE": "1307.80"},
        "percentChange": "1.00",
        "yearHigh": "1611.20",
        "yearLow": "1250.55",
        "stockTechnicalData": [{"days": 5, "bsePrice": "1285.14"}],
        "financials": {"stockFinancialMap": {}},
        "keyMetrics": {},
        "futureExpiryDates": ["2024-06-28"],
        "futureOverviewData": {"some": "data"},
        "analystView": [
            {"ratingName": "Strong Buy", "ratingValue": 1, "numberOfAnalystsLatest": 24}
        ],
        "recosBar": {"tickerRatingValue": 1, "meanValue": 1.6},
        "riskMeter": {"categoryName": "Moderate risk", "stdDev": 0.22},
        "shareholding": [{"categoryName": "Promoter", "categories": [{"percentage": "50.01"}]}],
        "stockCorporateActionData": {"bonus": [], "dividend": [], "splits": []},
        "stockDetailsReusableData": {
            "averageRating": "Strong Buy",
            "stockAnalyst": [{"ratingName": "Strong Buy"}],
            "peerCompanyList": [{"overallRating": "Bearish"}],
        },
        "recentNews": [{"headline": "h", "url": "u", "date": "2026-01-01", "summary": "s"}],
    }

    parsed = parsers.parse_stock(raw)

    assert parsed["exchange_code_bse"] == "500325"
    assert parsed["isin"] == "INE002A01018"
    assert parsed["current_price_nse"] == "1307.80"
    assert len(parsed["recent_news"]) == 1
    assert parsed["industry"] == "Oil & Gas Operations"
    assert parsed["average_rating"] == "Strong Buy"
    assert parsed["risk_meter"] == {"categoryName": "Moderate risk", "stdDev": 0.22}
    assert "stock_technical_data" not in parsed
    assert "financials" not in parsed


def test_parse_analyst_consensus() -> None:
    raw = {
        "analystView": [
            {"ratingName": "Strong Buy", "ratingValue": 1, "numberOfAnalystsLatest": "22"},
            {"ratingName": "Buy", "ratingValue": 2, "numberOfAnalystsLatest": "8"},
            {"ratingName": "Hold", "ratingValue": 3, "numberOfAnalystsLatest": "4"},
            {"ratingName": "Sell", "ratingValue": 4, "numberOfAnalystsLatest": "2"},
            {"ratingName": "Strong Sell", "ratingValue": 5, "numberOfAnalystsLatest": "1"},
            {"ratingName": "Total", "ratingValue": 6, "numberOfAnalystsLatest": "37"},
        ],
        "recosBar": {"tickerRatingValue": 1, "meanValue": 1.82},
        "stockDetailsReusableData": {"averageRating": "Strong Buy"},
    }

    parsed = parsers.parse_analyst_consensus(raw)
    assert parsed["strong_buy"] == 22
    assert parsed["buy"] == 8
    assert parsed["hold"] == 4
    assert parsed["sell"] == 2
    assert parsed["strong_sell"] == 1
    assert parsed["total_analysts"] == 37
    assert parsed["mean_rating"] == 1.82
    assert parsed["consensus_rating_value"] == 1
    assert parsed["consensus_label"] == "Strong Buy"


def test_parse_risk_meter() -> None:
    raw = {"riskMeter": {"categoryName": "Moderate risk", "stdDev": "0.2450"}}
    parsed = parsers.parse_risk_meter(raw)
    assert parsed["category_name"] == "Moderate risk"
    assert parsed["std_dev"] == 0.2450

    empty = parsers.parse_risk_meter({})
    assert empty["category_name"] is None
    assert empty["std_dev"] is None


def test_parse_target_price() -> None:
    raw = {
        "priceTarget": {
            "Mean": 1650.50,
            "High": 1800.00,
            "Low": 1400.00,
            "Median": 1640.00,
            "NumberOfEstimates": 32,
            "StandardDeviation": 85.20,
        },
        "recommendation": {"Mean": 1.75, "NumberOfRecommendations": 32},
        "priceTargetSnapshots": {
            "PriceTargetSnapshot": [
                {
                    "Age": "OneWeekAgo",
                    "Mean": 1640.00,
                    "High": 1800.00,
                    "Low": 1400.00,
                    "Median": 1630.00,
                    "NumberOfEstimates": 32,
                    "StandardDeviation": 84.00,
                }
            ]
        },
    }

    parsed = parsers.parse_target_price(raw)
    assert parsed["target_mean"] == 1650.50
    assert parsed["target_high"] == 1800.00
    assert parsed["target_low"] == 1400.00
    assert parsed["target_median"] == 1640.00
    assert parsed["target_num_estimates"] == 32
    assert parsed["target_std_dev"] == 85.20
    assert parsed["rec_mean"] == 1.75
    assert parsed["rec_num"] == 32
    assert len(parsed["snapshots"]) == 1
    assert parsed["snapshots"][0]["age"] == "OneWeekAgo"


def test_parse_stock_forecast() -> None:
    raw = {
        "measureCode": "EPS",
        "measureName": "Earnings Per Share",
        "periods": [
            {
                "FiscalPeriod": {"Year": 2025, "Type": "FY"},
                "Mean": 115.50,
                "High": 125.00,
                "Low": 105.00,
                "NumberOfEstimates": 28,
            },
            {
                "FiscalPeriod": {"Year": 2026, "Type": "FY"},
                "Mean": 132.00,
                "High": 145.00,
                "Low": 120.00,
                "NumberOfEstimates": 25,
            },
        ],
    }

    parsed = parsers.parse_stock_forecast(raw)
    assert parsed["measure_code"] == "EPS"
    assert parsed["measure_name"] == "Earnings Per Share"
    assert len(parsed["periods"]) == 2
    assert parsed["periods"][0]["fiscal_year"] == 2025
    assert parsed["periods"][0]["period_label"] == "FY"
    assert parsed["periods"][0]["mean_value"] == 115.50
    assert parsed["periods"][0]["num_estimates"] == 28


def test_parse_stock_forecast_nested_estimates_and_actuals() -> None:
    raw = {
        "measureCode": "EPS",
        "measureName": "EPS",
        "periods": [
            {
                "FiscalPeriod": {"Type": "FY", "Year": 2026},
                "Actuals": {"Actual": [{"Reported": 59.69, "NumberOfEstimates": 30}]},
                "Estimates": None,
            },
            {
                "FiscalPeriod": {"Type": "FY", "Year": 2027},
                "Actuals": None,
                "Estimates": {
                    "Estimate": [
                        {
                            "Mean": 63.07,
                            "High": 76.0,
                            "Low": 48.0,
                            "NumberOfEstimates": 23,
                            "Median": 62.0,
                        }
                    ]
                },
            },
        ],
    }

    parsed = parsers.parse_stock_forecast(raw)
    assert len(parsed["periods"]) == 2
    # Historical actual
    assert parsed["periods"][0]["fiscal_year"] == 2026
    assert parsed["periods"][0]["mean_value"] == 59.69
    assert parsed["periods"][0]["num_estimates"] == 30
    # Forward estimate
    assert parsed["periods"][1]["fiscal_year"] == 2027
    assert parsed["periods"][1]["mean_value"] == 63.07
    assert parsed["periods"][1]["high_value"] == 76.0
    assert parsed["periods"][1]["low_value"] == 48.0
    assert parsed["periods"][1]["num_estimates"] == 23


def test_parse_industry_search_excludes_active_stock_trends() -> None:
    raw = {
        "id": "S0003051",
        "commonName": "Tata Consultancy Services",
        "mgIndustry": "Software & Programming",
        "mgSector": "Technology",
        "stockType": "Equity",
        "exchangeCodeBse": "532540",
        "exchangeCodeNsi": "TCS",
        "bseRic": "TCS.BO",
        "nseRic": "TCS.NS",
        "activeStockTrends": {
            "shortTermTrends": "Bearish",
            "longTermTrends": "Moderately Bearish",
            "overallRating": "Moderately Bearish",
        },
    }
    parsed = parsers.parse_industry_search_item(raw)
    _assert_no_excluded_content(parsed)
    assert parsed["common_name"] == "Tata Consultancy Services"


def test_parse_trending_item_excludes_rating_fields() -> None:
    raw = {
        "ticker_id": "S0003015",
        "company_name": "Bajaj Finance",
        "price": "1141.20",
        "percent_change": "8.32",
        "overall_rating": "Bullish",
        "short_term_trends": "Bullish",
        "long_term_trends": "Bullish",
        "year_low": "787.42",
        "year_high": "1101.83",
    }
    parsed = parsers.parse_trending_item(raw)
    _assert_no_excluded_content(parsed)
    assert parsed["company_name"] == "Bajaj Finance"


def test_parse_most_active_item_excludes_rating_fields() -> None:
    """/NSE_most_active and /BSE_most_active weren't in CLAUDE.md's
    original list but carry the same fields — decision recorded in
    docs/PROMPT3_DATA_DICTIONARY.md to exclude them the same way."""
    raw = {
        "ticker": "RELIANCE.NS",
        "company": "Reliance Industries",
        "price": 2200.55,
        "percent_change": 0.70,
        "overall_rating": "Bullish",
        "short_term_trend": "Bullish",
        "long_term_trend": "Bullish",
    }
    parsed = parsers.parse_most_active_item(raw)
    _assert_no_excluded_content(parsed)


def test_parse_price_shocker_item_excludes_rating_fields() -> None:
    raw = {
        "tickerId": "X",
        "displayName": "Some Co",
        "price": 100.0,
        "percentChange": 5.0,
        "shortTermTrends": "Bullish",
        "longTermTrends": "Bearish",
        "overallRating": "Neutral",
    }
    parsed = parsers.parse_price_shocker_item(raw)
    _assert_no_excluded_content(parsed)


def test_parse_mutual_fund_item_keeps_star_rating() -> None:
    """Decided with user: star_rating is quantitative (NAV/returns-
    derived), not an analyst opinion — kept, not excluded."""
    raw = {
        "fund_name": "Axis Floater Fund",
        "latest_nav": 1393.72,
        "1_month_return": 0.33,
        "star_rating": 4,
    }
    parsed = parsers.parse_mutual_fund_item(raw)
    assert parsed["star_rating"] == 4


def test_parse_stock_recent_news_decodes_entities_and_strips_tags() -> None:
    """Found live on /company/INFY 2026-08-07: IndianAPI's recentNews
    copies publisher text through unsanitized. Real captured headline and
    summary strings, verbatim, from that inspection."""
    raw = {
        "companyName": "Infosys Ltd.",
        "companyProfile": {},
        "currentPrice": {},
        "financials": {},
        "keyMetrics": {},
        "stockCorporateActionData": {"bonus": [], "dividend": [], "splits": []},
        "recentNews": [
            {
                "headline": (
                    "Top Gainers &amp; Losers on 27 July: CarTrade Tech, "
                    "Laurus Labs, Infosys, Atul, TBO Tek, Anant Raj among "
                    "top gainers"
                ),
                "url": "https://example.com/a",
                "date": "2026-07-27",
                "summary": (
                    "Motilal Oswal maintains a buy call with a target "
                    "price of <span class='webrupee'>₹</span>1,170."
                ),
            }
        ],
    }

    parsed = parsers.parse_stock(raw)
    news = parsed["recent_news"][0]

    assert "&amp;" not in news["headline"]
    assert "Top Gainers & Losers on 27 July" in news["headline"]
    assert "<span" not in news["summary"]
    assert "target price of ₹1,170." in news["summary"]
    # url/date are untouched -- the cleaner only ever runs on the
    # known-plain-text fields.
    assert news["url"] == "https://example.com/a"
    assert news["date"] == "2026-07-27"


def test_parse_news_item_decodes_entities_and_strips_tags() -> None:
    raw = {
        "title": "Research &amp; Development spend rises",
        "summary": "See <b>full</b> report &mdash; details inside.",
        "url": "https://example.com/b",
        "image_url": None,
        "pub_date": "2026-07-27",
        "source": "Mint",
        "topics": ["markets"],
    }
    parsed = parsers.parse_news_item(raw)
    assert parsed["title"] == "Research & Development spend rises"
    assert parsed["summary"] == "See full report — details inside."


def test_parse_stock_shareholding_extracts_all_real_dates() -> None:
    """parse_stock_shareholding routes shareholding through the parser
    layer instead of reading raw directly (Prompt 13 audit, task #48),
    and keeps every real reporting date a category carries, not just
    the latest (fixed the same session the dii_pct/public_pct
    category-name bug below was discovered).

    Category names and the "holdingDate" key are the REAL ones
    IndianAPI returns (confirmed via a live /stock call against
    BAJFINANCE, ITC, TCS, HDFCBANK, RELIANCE -- identical every time),
    not fictional stand-ins. An earlier version of this fixture used a
    "date" key that was never actually exercised, since the prior
    parser never read any date field -- exactly how dii_pct/public_pct
    being silently None for every real company shipped undetected."""
    raw = {
        "shareholding": [
            {
                "categoryName": "Shareholding of Promoter and Promoter Group",
                "categories": [
                    {"percentage": "50.30", "holdingDate": "2025-12-31"},
                    {"percentage": "50.01", "holdingDate": "2026-03-31"},
                ],
            },
            {
                "categoryName": "FII",
                "categories": [
                    {"percentage": "24.00", "holdingDate": "2025-12-31"},
                    {"percentage": "23.45", "holdingDate": "2026-03-31"},
                ],
            },
            {
                "categoryName": "Mutual Fund/Insurance",
                "categories": [{"percentage": "15.20", "holdingDate": "2026-03-31"}],
            },
            {
                "categoryName": "Other",
                "categories": [{"percentage": "11.04", "holdingDate": "2026-03-31"}],
            },
            {
                "categoryName": "Empty Category",
                "categories": [{"percentage": None, "holdingDate": "2026-03-31"}],
            },
        ],
    }
    result = parsers.parse_stock_shareholding(raw)
    assert result["2025-12-31"] == {"promoter_pct": 50.30, "fii_pct": 24.00}
    assert result["2026-03-31"] == {
        "promoter_pct": 50.01,
        "fii_pct": 23.45,
        "dii_pct": 15.20,
        "public_pct": 11.04,
    }
    assert len(result) == 2  # exactly the 2 real dates present, nothing fabricated


def test_parse_stock_shareholding_empty() -> None:
    assert parsers.parse_stock_shareholding({}) == {}
    assert parsers.parse_stock_shareholding({"shareholding": None}) == {}
    assert parsers.parse_stock_shareholding({"shareholding": []}) == {}


def test_clean_news_text_passes_through_plain_strings_and_non_strings() -> None:
    assert parsers._clean_news_text("Plain headline, no markup") == "Plain headline, no markup"
    assert parsers._clean_news_text(None) is None
