"""
parse_stock_dividends -- real field names confirmed via
scripts/verify_dividend_data.py against BAJFINANCE and ITC's actual
/stock responses (stockCorporateActionData.dividend[]), not guessed at.
Same real-data discipline as test_indianapi_valuation.py.
"""

from __future__ import annotations

from app.services.indianapi.parsers import parse_stock_dividends


def _dividend_item(**overrides: object) -> dict:
    # Real shape captured from BAJFINANCE's /stock response.
    base = {
        "tickerId": "S0003015",
        "companyName": "Bajaj Finance",
        "remarks": "Rs.6.0000 per share(600%)Final Dividend",
        "recordDate": "2026-06-30",
        "xdDate": "2026-06-30",
        "interimOrFinal": "Final",
        "instrumentType": 5,
        "value": 6,
        "percentage": 600,
        "dateOfAnnouncement": "2026-04-29",
        "bookClosureStartDate": "",
        "bookClosureEndDate": "",
        "sortDate": "2026-06-30",
    }
    base.update(overrides)
    return base


def test_parse_stock_dividends_extracts_real_fields() -> None:
    raw = {"stockCorporateActionData": {"dividend": [_dividend_item()]}}
    result = parse_stock_dividends(raw)
    assert result == [{"ex_date": "2026-06-30", "amount_per_share": 6.0, "dividend_type": "Final"}]


def test_parse_stock_dividends_handles_multiple_entries() -> None:
    raw = {
        "stockCorporateActionData": {
            "dividend": [
                _dividend_item(xdDate="2026-06-30", value=6, interimOrFinal="Final"),
                _dividend_item(xdDate="2025-05-30", value=44, interimOrFinal="Final"),
                _dividend_item(xdDate="2025-05-09", value=12, interimOrFinal="Special"),
            ]
        }
    }
    result = parse_stock_dividends(raw)
    assert len(result) == 3
    assert result[1]["amount_per_share"] == 44.0
    assert result[2]["dividend_type"] == "Special"


def test_parse_stock_dividends_handles_missing_data() -> None:
    assert parse_stock_dividends({}) == []
    assert parse_stock_dividends({"stockCorporateActionData": {}}) == []
    assert parse_stock_dividends({"stockCorporateActionData": {"dividend": []}}) == []


def test_parse_stock_dividends_skips_entries_missing_ex_date_or_value() -> None:
    raw = {
        "stockCorporateActionData": {
            "dividend": [
                _dividend_item(xdDate=None),
                _dividend_item(value=None),
                _dividend_item(),  # valid
            ]
        }
    }
    result = parse_stock_dividends(raw)
    assert len(result) == 1


def test_parse_stock_dividends_skips_non_numeric_value() -> None:
    raw = {"stockCorporateActionData": {"dividend": [_dividend_item(value="not-a-number")]}}
    assert parse_stock_dividends(raw) == []
