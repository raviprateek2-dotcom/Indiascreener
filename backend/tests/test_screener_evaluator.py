"""Screener evaluator — pure function tests, no database needed."""

from __future__ import annotations

from app.services.screener.evaluator import diagnose_empty_query, evaluate, run_screen
from app.services.screener.query import parse_query


def test_simple_condition_matches() -> None:
    query = parse_query({"type": "condition", "metric": "pe", "operator": "lt", "value": 20})
    assert evaluate(query, {"pe": 15}) is True
    assert evaluate(query, {"pe": 25}) is False


def test_missing_field_never_matches() -> None:
    query = parse_query({"type": "condition", "metric": "pe", "operator": "lt", "value": 20})
    assert evaluate(query, {}) is False
    assert evaluate(query, {"pe": None}) is False


def test_and_group_requires_all_conditions() -> None:
    raw = {
        "type": "group",
        "logic": "AND",
        "conditions": [
            {"type": "condition", "metric": "roe", "operator": "gte", "value": 15},
            {"type": "condition", "metric": "debt_to_equity", "operator": "lt", "value": 0.5},
        ],
    }
    query = parse_query(raw)
    assert evaluate(query, {"roe": 20, "debt_to_equity": 0.2}) is True
    assert evaluate(query, {"roe": 20, "debt_to_equity": 0.9}) is False
    assert evaluate(query, {"roe": 10, "debt_to_equity": 0.2}) is False


def test_or_group_requires_any_condition() -> None:
    raw = {
        "type": "group",
        "logic": "OR",
        "conditions": [
            {"type": "condition", "metric": "roe", "operator": "gte", "value": 25},
            {"type": "condition", "metric": "pe", "operator": "lt", "value": 10},
        ],
    }
    query = parse_query(raw)
    assert evaluate(query, {"roe": 30, "pe": 50}) is True
    assert evaluate(query, {"roe": 5, "pe": 5}) is True
    assert evaluate(query, {"roe": 5, "pe": 50}) is False


def test_nested_group_logic() -> None:
    # (roe >= 15 AND debt_to_equity < 0.5) OR pe < 8
    raw = {
        "type": "group",
        "logic": "OR",
        "conditions": [
            {
                "type": "group",
                "logic": "AND",
                "conditions": [
                    {"type": "condition", "metric": "roe", "operator": "gte", "value": 15},
                    {
                        "type": "condition",
                        "metric": "debt_to_equity",
                        "operator": "lt",
                        "value": 0.5,
                    },
                ],
            },
            {"type": "condition", "metric": "pe", "operator": "lt", "value": 8},
        ],
    }
    query = parse_query(raw)
    assert evaluate(query, {"roe": 20, "debt_to_equity": 0.3, "pe": 30}) is True
    assert evaluate(query, {"roe": 5, "debt_to_equity": 0.3, "pe": 5}) is True
    assert evaluate(query, {"roe": 5, "debt_to_equity": 0.9, "pe": 30}) is False


def test_between_operator() -> None:
    query = parse_query(
        {"type": "condition", "metric": "pe", "operator": "between", "value": [10, 20]}
    )
    assert evaluate(query, {"pe": 15}) is True
    assert evaluate(query, {"pe": 9}) is False
    assert evaluate(query, {"pe": 21}) is False
    assert evaluate(query, {"pe": 10}) is True
    assert evaluate(query, {"pe": 20}) is True


def test_run_screen_filters_a_list_of_rows() -> None:
    query = parse_query({"type": "condition", "metric": "roe", "operator": "gte", "value": 15})
    rows = [
        {"symbol": "A", "roe": 20},
        {"symbol": "B", "roe": 5},
        {"symbol": "C", "roe": 15},
        {"symbol": "D", "roe": None},
    ]
    result = run_screen(query, rows)
    assert {r["symbol"] for r in result} == {"A", "C"}


# --------------------------------------------------------------------------
# Prompt 17 Slice D -- diagnose_empty_query
# --------------------------------------------------------------------------


def test_diagnose_empty_query_identifies_the_most_restrictive_filter() -> None:
    # pe < 0.001 matches nobody on its own; roe > 5 and market_cap > 1000
    # both match everybody. pe is unambiguously the binding constraint.
    raw = {
        "type": "group",
        "logic": "AND",
        "conditions": [
            {"type": "condition", "metric": "pe", "operator": "lt", "value": 0.001},
            {"type": "condition", "metric": "roe", "operator": "gt", "value": 5},
            {"type": "condition", "metric": "market_cap", "operator": "gt", "value": 1000},
        ],
    }
    query = parse_query(raw)
    rows = [
        {"symbol": "A", "pe": 20, "roe": 15, "market_cap": 5000},
        {"symbol": "B", "pe": 30, "roe": 10, "market_cap": 8000},
        {"symbol": "C", "pe": 15, "roe": 20, "market_cap": 3000},
    ]
    assert run_screen(query, rows) == []  # confirm it's actually empty first

    hint = diagnose_empty_query(query, rows)
    assert hint is not None
    assert hint["binding_metric"] == "pe"
    assert hint["would_match"] == 3  # removing the pe condition unlocks all 3
    assert hint["suggested_value"] is not None


def test_diagnose_empty_query_none_for_or_logic() -> None:
    raw = {
        "type": "group",
        "logic": "OR",
        "conditions": [
            {"type": "condition", "metric": "pe", "operator": "lt", "value": -1},
            {"type": "condition", "metric": "roe", "operator": "gt", "value": 1000},
        ],
    }
    query = parse_query(raw)
    rows = [{"symbol": "A", "pe": 20, "roe": 15}]
    assert diagnose_empty_query(query, rows) is None


def test_diagnose_empty_query_none_for_a_nested_group() -> None:
    raw = {
        "type": "group",
        "logic": "AND",
        "conditions": [
            {
                "type": "group",
                "logic": "OR",
                "conditions": [
                    {"type": "condition", "metric": "pe", "operator": "lt", "value": -1},
                    {"type": "condition", "metric": "roe", "operator": "gt", "value": 1000},
                ],
            },
            {"type": "condition", "metric": "market_cap", "operator": "gt", "value": 1},
        ],
    }
    query = parse_query(raw)
    rows = [{"symbol": "A", "pe": 20, "roe": 15, "market_cap": 5000}]
    assert diagnose_empty_query(query, rows) is None


def test_diagnose_empty_query_none_for_a_single_condition() -> None:
    query = parse_query({"type": "condition", "metric": "pe", "operator": "lt", "value": -1})
    rows = [{"symbol": "A", "pe": 20}]
    assert diagnose_empty_query(query, rows) is None


def test_diagnose_empty_query_none_when_no_single_removal_helps() -> None:
    # Both conditions individually still match zero rows -- no single
    # filter is "the" binding one.
    raw = {
        "type": "group",
        "logic": "AND",
        "conditions": [
            {"type": "condition", "metric": "pe", "operator": "lt", "value": -1},
            {"type": "condition", "metric": "roe", "operator": "gt", "value": 1000},
        ],
    }
    query = parse_query(raw)
    rows = [{"symbol": "A", "pe": 20, "roe": 15}]
    assert diagnose_empty_query(query, rows) is None
