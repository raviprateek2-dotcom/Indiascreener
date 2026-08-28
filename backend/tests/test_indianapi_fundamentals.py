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


def test_parse_stock_financials_nulls_ratios_from_near_zero_denominator() -> None:
    # Near-zero revenue makes opm_pct/net_margin explode past the
    # NUMERIC(9,4) column bound (max magnitude < 10^5). Such artifacts must be
    # nulled, not stored/overflowed (regression: ACL/ALGOQUANT/ASIANHOTNR
    # backfill failed with a psycopg NumericValueOutOfRange before this).
    period = _period("Annual", "2026-03-31")
    period["stockFinancialMap"]["INC"] = [
        _fin_item("Revenue", "0.01"),
        _fin_item("TotalRevenue", "0.01"),
        _fin_item("NetIncome", "80775.00"),
        _fin_item("DilutedNormalizedEPS", "59.76"),
        _fin_item("OperatingIncome", "121342.00"),
    ]
    r = parse_stock_financials({"financials": [period]})[0]
    # raw margins would be ~1.2e9% and ~8e8% -> nulled
    assert r["opm_pct"] is None
    assert r["net_margin"] is None
    # a real, in-bound ratio is still stored
    assert r["debt_to_equity"] is not None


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


# --------------------------------------------------------------------------
# Prompt 17 Slice A -- new derived ratios. Figures below are the real
# captured Reliance Annual period from
# backend/scripts/output/prompt3_raw_responses.json (see migration
# 905a6386eb00's docstring for the raw-field mapping), not invented
# numbers -- the assertions were checked against that real parser
# output before being written here, same discipline as the pre-existing
# ROE/debt-to-equity/net-margin assertions above.
# --------------------------------------------------------------------------


def _period_full(period_type: str, end_date: str) -> dict:
    """Same shape as _period() above, extended with every Prompt 17
    Slice A field, using real values from the captured Reliance
    response."""
    period = _period(period_type, end_date)
    period["stockFinancialMap"]["INC"].extend(
        [
            _fin_item("GrossProfit", "337540.00"),
            _fin_item("CostofRevenueTotal", "738135.00"),
            _fin_item("Depreciation/Amortization", "58941.00"),
            _fin_item("InterestInc(Exp)Net-Non-OpTotal", "-1461"),
            _fin_item("ProvisionforIncomeTaxes", "27552.00"),
            _fin_item("NetIncomeBeforeTaxes", "108327.00"),
        ]
    )
    period["stockFinancialMap"]["BAL"].extend(
        [
            _fin_item("Cash", "98592.00"),
            _fin_item("TotalCurrentAssets", "594249.00"),
            _fin_item("TotalInventory", "166941.00"),
            _fin_item("AccountsReceivable-TradeNet", "58491.00"),
            _fin_item("AccountsPayable", "78141.00"),
            _fin_item("Property/Plant/EquipmentTotal-Net", "943374.00"),
        ]
    )
    period["stockFinancialMap"]["CAS"] = [
        _fin_item("CashfromOperatingActivities", "192113.00"),
        _fin_item("CapitalExpenditures", "-122916"),
    ]
    return period


def test_parse_stock_financials_slice_a_ratios_against_real_reliance_figures() -> None:
    raw = {"financials": [_period_full("Annual", "2026-03-31")]}
    r = parse_stock_financials(raw)[0]

    revenue = 1075675.00
    assert r["gross_profit"] == 337540.00
    assert r["cost_of_revenue"] == 738135.00
    # gross_margin = gross_profit / revenue * 100
    assert round(r["gross_margin"], 2) == round(337540.00 / revenue * 100, 2)
    # ebitda = operating_profit (121342, from the base _period fixture) +
    # depreciation_amortization
    assert r["ebitda"] == 121342.00 + 58941.00
    assert round(r["ebitda_margin"], 2) == round(r["ebitda"] / revenue * 100, 2)
    # current_ratio / quick_ratio
    total_current_liabilities = 541254.00
    assert round(r["current_ratio"], 4) == round(594249.00 / total_current_liabilities, 4)
    assert round(r["quick_ratio"], 4) == round(
        (594249.00 - 166941.00) / total_current_liabilities, 4
    )
    # inventory/receivable/payable days, all *365 over cost_of_revenue or
    # revenue as appropriate
    assert round(r["inventory_days"], 2) == round(166941.00 / 738135.00 * 365, 2)
    assert round(r["receivable_days"], 2) == round(58491.00 / revenue * 365, 2)
    assert round(r["payable_days"], 2) == round(78141.00 / 738135.00 * 365, 2)
    assert round(r["cash_conversion_cycle"], 2) == round(
        r["inventory_days"] + r["receivable_days"] - r["payable_days"], 2
    )
    assert round(r["fixed_asset_turnover"], 4) == round(revenue / 943374.00, 4)
    # interest_expense: the raw net figure is -1461 (a net EXPENSE, since
    # negative) -- sign-flipped to a positive expense magnitude.
    assert r["interest_expense"] == 1461.00
    assert round(r["interest_coverage"], 4) == round(121342.00 / 1461.00, 4)
    # net_debt_to_ebitda = (total_debt - cash) / ebitda
    assert round(r["net_debt_to_ebitda"], 4) == round((398000.00 - 98592.00) / r["ebitda"], 4)
    # roa = net_profit / total_assets * 100
    assert round(r["roa"], 4) == round(80775.00 / 2178140.00 * 100, 4)
    # roic: NOPAT / invested_capital * 100, NOPAT = operating_profit *
    # (1 - effective_tax_rate), effective_tax_rate = tax_expense / pretax
    effective_tax_rate = 27552.00 / 108327.00
    invested_capital = 398000.00 + 904030.00 - 98592.00
    expected_roic = 121342.00 * (1 - effective_tax_rate) / invested_capital * 100
    assert round(r["roic"], 4) == round(expected_roic, 4)
    # ocf_to_net_profit
    assert round(r["ocf_to_net_profit"], 4) == round(192113.00 / 80775.00, 4)
    # fcf: capex arrives negative (a real outflow) -- fcf ADDS it, not
    # subtracts
    assert r["fcf"] == 192113.00 + (-122916.00)
    assert round(r["fcf_capex_intensity"], 4) == round(122916.00 / revenue * 100, 4)


def test_parse_stock_financials_interest_coverage_none_when_net_interest_income() -> None:
    """A company with net interest INCOME (the raw figure is positive,
    e.g. a debt-light company earning more on investments than it pays)
    has no interest burden to cover -- interest_expense and
    interest_coverage should both be None, not a fabricated negative
    expense or a coverage ratio that implies a burden that doesn't
    exist."""
    period = _period_full("Annual", "2026-03-31")
    period["stockFinancialMap"]["INC"] = [
        item
        for item in period["stockFinancialMap"]["INC"]
        if item["key"] != "InterestInc(Exp)Net-Non-OpTotal"
    ] + [_fin_item("InterestInc(Exp)Net-Non-OpTotal", "3218.00")]
    raw = {"financials": [period]}
    r = parse_stock_financials(raw)[0]
    assert r["interest_expense"] is None
    assert r["interest_coverage"] is None


def test_parse_stock_financials_slice_a_none_when_bank_like_fields_absent() -> None:
    """A bank's real /stock response doesn't carry GrossProfit,
    TotalInventory, TotalCurrentAssets, Cash, or
    Depreciation/Amortization at all (confirmed for real against a
    captured HDFC Bank response, not assumed) -- every metric that
    depends on those fields must degrade to None cleanly, not raise or
    silently compute a wrong number from a missing input treated as
    zero."""
    raw = {"financials": [_period("Annual", "2026-03-31")]}  # the bank-shaped base fixture
    r = parse_stock_financials(raw)[0]
    for field in (
        "gross_profit",
        "gross_margin",
        "ebitda",
        "ebitda_margin",
        "current_ratio",
        "quick_ratio",
        "inventory_days",
        "receivable_days",
        "payable_days",
        "cash_conversion_cycle",
        "fixed_asset_turnover",
        "interest_expense",
        "interest_coverage",
        "net_debt_to_ebitda",
        "roic",
    ):
        assert r[field] is None, f"{field} should be None, got {r[field]!r}"
    # But roa, ocf_to_net_profit, fcf are NOT in that list -- they don't
    # depend on the bank-absent fields, and should still degrade to None
    # here too since this fixture also omits Cash/CashfromOperatingActivities/
    # CapitalExpenditures (it's the base _period fixture, not _period_full)
    # -- confirming they're independently gated on their own real inputs,
    # not accidentally always-None or always-populated regardless of input.
    assert r["fcf"] is None
    assert r["ocf_to_net_profit"] is None
