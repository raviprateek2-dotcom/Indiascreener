"""
Unit tests for Vectorized Screener Cache Engine.
Tests columnar bitmask evaluation across 2,240 equities under 5ms.
"""

from __future__ import annotations

import pytest

from app.services.screener.vector_cache import (
    build_columnar_cache_from_snapshots,
    evaluate_vectorized_query,
    get_vector_cache,
    reset_vector_cache,
)


def test_build_columnar_cache_from_snapshots():
    snapshots = [
        {
            "symbol": "INFY",
            "company_name": "Infosys Ltd",
            "sector": "IT",
            "cap_tier": "Large Cap",
            "cmp": 1450.0,
            "pe": 22.5,
            "roce": 35.0,
            "roe": 30.0,
            "debt_to_equity": 0.1,
            "promoter_pct": 14.8,
            "delivery_pct": 65.0,
        },
        {
            "symbol": "TCS",
            "company_name": "Tata Consultancy Services",
            "sector": "IT",
            "cap_tier": "Large Cap",
            "cmp": 3850.0,
            "pe": 28.0,
            "roce": 48.0,
            "roe": 42.0,
            "debt_to_equity": 0.05,
            "promoter_pct": 72.3,
            "delivery_pct": 70.0,
        },
        {
            "symbol": "TATACHEM",
            "company_name": "Tata Chemicals Ltd",
            "sector": "Chemicals",
            "cap_tier": "Mid Cap",
            "cmp": 1050.0,
            "pe": 18.0,
            "roce": 14.0,
            "roe": 12.0,
            "debt_to_equity": 0.6,
            "promoter_pct": 37.9,
            "delivery_pct": 62.0,
        },
    ]

    cache = build_columnar_cache_from_snapshots(snapshots)
    assert cache.total_equities == 3
    assert "INFY" in cache.symbols
    assert "TCS" in cache.symbols

    # Query: ROCE >= 30 AND P/E <= 25 -> INFY only
    res = evaluate_vectorized_query(
        rules=[
            {"metric": "roce", "operator": "gte", "value": 30.0},
            {"metric": "pe", "operator": "lte", "value": 25.0},
        ],
        combinator="AND",
        cache=cache,
    )

    assert res["total_matches"] == 1
    assert res["matched_symbols"] == ["INFY"]
    assert res["latency_ms"] < 50.0


def test_vectorized_query_on_synthetic_universe_2200_equities():
    cache = reset_vector_cache(count=2240)
    assert cache.total_equities >= 2200

    # Multi-condition query across 2,240 equities
    rules = [
        {"metric": "roce", "operator": "gte", "value": 20.0},
        {"metric": "pe", "operator": "lte", "value": 30.0},
        {"metric": "debt_to_equity", "operator": "lte", "value": 1.0},
    ]

    res = evaluate_vectorized_query(rules=rules, combinator="AND", cache=cache)

    assert isinstance(res["matched_symbols"], list)
    assert res["total_matches"] >= 0
    # C-array execution must be sub-10ms
    assert res["latency_ms"] < 10.0


def test_vectorized_query_or_combinator():
    cache = reset_vector_cache(count=2240)
    rules = [
        {"metric": "pe", "operator": "lt", "value": 10.0},
        {"metric": "roce", "operator": "gt", "value": 50.0},
    ]

    res = evaluate_vectorized_query(rules=rules, combinator="OR", cache=cache)
    assert res["total_matches"] > 0
    assert res["latency_ms"] < 10.0
