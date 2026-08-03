"""
CLAUDE.md rule 2 at the *storage* layer -- BUILD_PLAN.md Prompt 6 prep.

The existing compliance tests (test_indianapi_compliance.py) check the
client layer: forbidden endpoints are never called, routers never import
the client. None of them assert anything about what gets written to the
database, which is why `_do_ingest_market_wide` storing raw responses
went unnoticed.

These tests close that gap. They are deliberately written against the
*real* field names captured from live responses (see
docs/PROMPT3_DATA_DICTIONARY.md), including the camelCase spellings the
most-active and shocker endpoints use, since a strip that only handles
snake_case would pass a naive test and still leak.
"""

from __future__ import annotations

import json

from app.services.indianapi import parsers

# Every spelling of the excluded fields seen across the four endpoints.
FORBIDDEN_KEY_FRAGMENTS = (
    "rating",
    "trend",
)


def _assert_no_forbidden_keys(payload: object, context: str) -> None:
    """
    Serialise and scan, rather than checking a known key list: the point
    of an allowlist is that unexpected fields are excluded too, so the
    assertion should fail on anything rating-ish regardless of name.
    """
    blob = json.dumps(payload).lower()
    for fragment in FORBIDDEN_KEY_FRAGMENTS:
        assert fragment not in blob, f"{context}: found {fragment!r} in stored payload"


def _trending_response() -> dict:
    """Real /trending shape, per the data dictionary."""
    item = {
        "ticker_id": "S0003018",
        "company_name": "Bajaj Finance",
        "price": "1150.50",
        "percent_change": "1.22",
        "net_change": "13.90",
        "volume": "2500000",
        "date": "2026-08-03",
        "time": "15:30",
        "year_low": "787.42",
        "year_high": "1101.83",
        "overall_rating": "Bullish",
        "short_term_trends": "Bullish",
        "long_term_trends": "Bearish",
    }
    return {"trending_stocks": {"top_gainers": [item], "top_losers": [dict(item)]}}


def _most_active_response() -> list[dict]:
    """Real /NSE_most_active shape -- camelCase rating fields."""
    return [
        {
            "ticker": "IOC",
            "company": "Indian Oil Corporation",
            "price": 247.5,
            "percent_change": 1.1,
            "net_change": 2.7,
            "volume": 9000000,
            "open": 247.5,
            "high": 257.06,
            "low": 247.0,
            "52_week_low": 223.3,
            "52_week_high": 338.6,
            "overallRating": "Bullish",
            "shortTermTrends": "Bullish",
            "longTermTrends": "Neutral",
        }
    ]


def _price_shockers_response() -> dict:
    item = {
        "ticker": "ZQSHOCK",
        "company": "ZQ Shocker Ltd",
        "price": "2509.90",
        "percent_change": "8.10",
        "volume": "120000",
        "open": "2329.50",
        "high": "2509.90",
        "low": "2321",
        "overallRating": "Bullish",
        "shortTermTrends": "Bullish",
        "longTermTrends": "Bullish",
    }
    return {"NSE_PriceShocker": [item], "BSE_PriceShocker": [dict(item)]}


def _52wk_response() -> dict:
    return {
        "NSE_52WeekHighLow": {
            "high52Week": [
                {
                    "ticker": "ZQHI",
                    "company": "ZQ High Ltd",
                    "price": 641.95,
                    "52_week_high": 641.95,
                }
            ],
            "low52Week": [
                {"ticker": "ZQLO", "company": "ZQ Low Ltd", "price": 0.27, "52_week_low": 0.27}
            ],
        },
        "BSE_52WeekHighLow": {"high52Week": [], "low52Week": []},
    }


def test_trending_strips_rating_and_trend_fields() -> None:
    parsed = parsers.parse_trending(_trending_response())
    _assert_no_forbidden_keys(parsed, "/trending")
    # The useful fields survive -- stripping must not gut the payload.
    assert parsed["top_gainers"][0]["company_name"] == "Bajaj Finance"
    assert parsed["top_gainers"][0]["percent_change"] == "1.22"
    assert len(parsed["top_losers"]) == 1


def test_most_active_strips_camelcase_rating_fields() -> None:
    parsed = parsers.parse_most_active(_most_active_response())
    _assert_no_forbidden_keys(parsed, "/NSE_most_active")
    item = parsed["items"][0]
    # `_parse_trend_item` normalises this endpoint's `ticker`/`company`
    # onto the shared `ticker_id`/`company_name` keys, so all four
    # market-pulse endpoints hand the UI one shape instead of three.
    assert item["ticker_id"] == "IOC"
    assert item["company_name"] == "Indian Oil Corporation"
    # Real daily OHLC on this endpoint is kept -- it isn't rating data.
    assert item["open"] == 247.5
    assert item["high"] == 257.06
    assert item["low"] == 247.0
    # This endpoint spells 52-week context as `52_week_low`/`52_week_high`;
    # it was being dropped before the allowlist learned that spelling.
    assert item["year_low"] == 223.3
    assert item["year_high"] == 338.6


def test_price_shockers_strips_rating_fields_on_both_exchanges() -> None:
    parsed = parsers.parse_price_shockers(_price_shockers_response())
    _assert_no_forbidden_keys(parsed, "/price_shockers")
    assert len(parsed["nse"]) == 1
    assert len(parsed["bse"]) == 1


def test_52_week_high_low_passes_through_allowlist() -> None:
    parsed = parsers.parse_52_week_high_low(_52wk_response())
    _assert_no_forbidden_keys(parsed, "/fetch_52_week_high_low_data")
    assert parsed["nse"]["high"][0]["ticker"] == "ZQHI"
    assert parsed["nse"]["low"][0]["week_52_low"] == 0.27
    assert parsed["bse"]["high"] == []


def test_unknown_fields_are_excluded_by_default() -> None:
    """
    The allowlist's real job: a field IndianAPI adds tomorrow must not
    appear, without anyone having to notice and block it.
    """
    response = _trending_response()
    response["trending_stocks"]["top_gainers"][0]["someFutureAnalystField"] = "Strong Buy"
    parsed = parsers.parse_trending(response)
    assert "someFutureAnalystField" not in json.dumps(parsed)


def test_every_cached_endpoint_has_a_parser() -> None:
    """
    The worker looks parsers up by cache type. If a new cached endpoint
    is added without one, this fails rather than the worker falling back
    to storing raw.
    """
    from app.worker import _MARKET_WIDE_SNAPSHOT_ENDPOINTS

    for cache_type, _path in _MARKET_WIDE_SNAPSHOT_ENDPOINTS:
        assert cache_type in parsers.SNAPSHOT_PARSERS, f"no parser for {cache_type}"
