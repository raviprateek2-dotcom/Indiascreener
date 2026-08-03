"""
fundamentals.Annual/Quarterly ingestion — the piece originally deferred
out of Prompt 3 because the real field names inside /stock's
financials[].stockFinancialMap.{INC,BAL,CAS} hadn't been verified. Fixed
in a follow-up pass using data already captured from a real Reliance
/stock call (see docs/PROMPT3_DATA_DICTIONARY.md) rather than a fresh
guess.
"""

from __future__ import annotations

from app.services.indianapi.parsers import parse_stock_financials
from app.worker import _annual_fiscal_year_label, _quarterly_label


def _fin_item(key: str, value: str) -> dict:
    return {"displayName": key, "key": key, "value": value, "qoQComp": None, "yqoQComp": None}


def _period(period_type: str, end_date: str) -> dict:
    return {
        "Type": period_type,
        "EndDate": end_date,
        "FiscalYear": "2026",
        "StatementDate": "2021-03-31",
        "fiscalPeriodNumber": 0,
        "stockFinancialMap": {
            "INC": [
                _fin_item("Revenue", "1075675.00"),
                _fin_item("TotalRevenue", "1075675.00"),
                _fin_item("NetIncome", "80775.00"),
                _fin_item("DilutedNormalizedEPS", "59.76"),
                _fin_item("OperatingIncome", "121342.00"),
            ],
            "BAL": [
                _fin_item("TotalEquity", "904030.00"),
                _fin_item("TotalDebt", "398000.00"),
                _fin_item("TotalAssets", "2178140.00"),
                _fin_item("TotalCurrentLiabilities", "541254.00"),
            ],
            "CAS": [],
        },
    }


def test_parse_stock_financials_computes_ratios() -> None:
    raw = {"financials": [_period("Annual", "2026-03-31")]}
    results = parse_stock_financials(raw)
    assert len(results) == 1
    r = results[0]
    assert r["revenue"] == 1075675.00
    assert r["net_profit"] == 80775.00
    assert r["eps"] == 59.76
    # ROE = net_profit / total_equity * 100
    assert round(r["roe"], 2) == round(80775.00 / 904030.00 * 100, 2)
    # debt/equity = total_debt / total_equity
    assert round(r["debt_to_equity"], 4) == round(398000.00 / 904030.00, 4)
    # net margin = net_profit / revenue * 100
    assert round(r["net_margin"], 2) == round(80775.00 / 1075675.00 * 100, 2)
    # operating_profit is OperatingIncome persisted as-is (already fetched
    # for the ROCE calc above, previously discarded afterward)
    assert r["operating_profit"] == 121342.00
    # opm_pct = operating_profit / revenue * 100
    assert round(r["opm_pct"], 2) == round(121342.00 / 1075675.00 * 100, 2)


def test_parse_stock_financials_opm_pct_none_when_operating_income_missing() -> None:
    period = _period("Annual", "2026-03-31")
    period["stockFinancialMap"]["INC"] = [
        item for item in period["stockFinancialMap"]["INC"] if item["key"] != "OperatingIncome"
    ]
    raw = {"financials": [period]}
    r = parse_stock_financials(raw)[0]
    assert r["operating_profit"] is None
    assert r["opm_pct"] is None


def test_parse_stock_financials_skips_unknown_period_types() -> None:
    raw = {
        "financials": [{"Type": "SomethingElse", "EndDate": "2026-03-31", "stockFinancialMap": {}}]
    }
    assert parse_stock_financials(raw) == []


def test_parse_stock_financials_handles_missing_financials_key() -> None:
    assert parse_stock_financials({}) == []


def test_annual_fiscal_year_label() -> None:
    assert _annual_fiscal_year_label("2026-03-31") == "2025-2026"
    assert _annual_fiscal_year_label("2020-03-31") == "2019-2020"
    assert _annual_fiscal_year_label("not-a-date") is None


def test_quarterly_label_matches_real_observed_fiscal_years() -> None:
    # Verified against real data: EndDate 2026-06-30 carried
    # FiscalYear=2027 in the raw /stock response (see
    # docs/PROMPT3_DATA_DICTIONARY.md) — these assertions match that,
    # not an assumed convention.
    assert _quarterly_label("2026-06-30") == "Q1FY27"
    assert _quarterly_label("2025-12-31") == "Q3FY26"
    assert _quarterly_label("2024-03-31") == "Q4FY24"
    assert _quarterly_label("2025-09-30") == "Q2FY26"
