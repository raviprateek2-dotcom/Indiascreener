"""Screener evaluator — pure function tests, no database needed."""

from __future__ import annotations

from app.services.screener.evaluator import evaluate, run_screen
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
