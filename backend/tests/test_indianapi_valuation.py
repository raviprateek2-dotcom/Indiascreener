"""parse_stock_valuation — real field names confirmed from a captured
Reliance /stock response (docs/PROMPT3_DATA_DICTIONARY.md)."""

from __future__ import annotations

from app.services.indianapi.parsers import parse_stock_valuation


def _km_item(key: str, value: object) -> dict:
    return {"key": key, "value": value, "displayName": key}


def test_parse_stock_valuation_extracts_real_fields() -> None:
    raw = {
        "keyMetrics": {
            "valuation": [
                _km_item("pPerEExcludingExtraordinaryItemsMostRecentFiscalYear", "21.66"),
                _km_item("priceToBookMostRecentFiscalYear", "1.94"),
            ],
            "priceandVolume": [
                _km_item("marketCap", "1769108.78"),
            ],
        }
    }
    result = parse_stock_valuation(raw)
    assert result["pe"] == 21.66
    assert result["ptb"] == 1.94
    assert result["market_cap"] == 1769108.78


def test_parse_stock_valuation_handles_missing_keymetrics() -> None:
    result = parse_stock_valuation({})
    assert result == {"pe": None, "ptb": None, "market_cap": None}


def test_parse_stock_valuation_handles_null_value() -> None:
    raw = {
        "keyMetrics": {
            "valuation": [_km_item("pPerEExcludingExtraordinaryItemsMostRecentFiscalYear", None)]
        }
    }
    result = parse_stock_valuation(raw)
    assert result["pe"] is None
