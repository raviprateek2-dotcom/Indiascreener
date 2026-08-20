"""
Tests for Custom Mathematical Formula AST Evaluator in Screener.
CLAUDE.md Rule 3: Zero eval/exec on user input.
"""

from __future__ import annotations

import pytest

from app.services.screener.evaluator import evaluate, run_screen
from app.services.screener.query import (
    FormulaCondition,
    MathOperator,
    QueryGroup,
    UnknownMetricError,
    parse_query,
)


def test_formula_condition_parsing_and_evaluation():
    # Construct formula: (roe / pe) >= 1.0
    query_dict = {
        "type": "formula_condition",
        "formula": {
            "type": "binary_formula",
            "left": {"type": "metric", "name": "roe"},
            "math_op": "div",
            "right": {"type": "metric", "name": "pe"},
        },
        "operator": "gte",
        "value": 1.0,
    }

    parsed = parse_query(query_dict)
    assert isinstance(parsed, FormulaCondition)
    assert parsed.formula.math_op == MathOperator.DIV

    # Company A: roe = 25, pe = 20 -> roe/pe = 1.25 >= 1.0 -> True
    row_a = {"symbol": "COMPA", "roe": 25.0, "pe": 20.0}
    assert evaluate(parsed, row_a) is True

    # Company B: roe = 15, pe = 30 -> roe/pe = 0.5 < 1.0 -> False
    row_b = {"symbol": "COMPB", "roe": 15.0, "pe": 30.0}
    assert evaluate(parsed, row_b) is False


def test_formula_condition_safe_division_by_zero():
    # Construct formula: (market_cap / revenue) < 5.0
    query_dict = {
        "type": "formula_condition",
        "formula": {
            "type": "binary_formula",
            "left": {"type": "metric", "name": "market_cap"},
            "math_op": "div",
            "right": {"type": "metric", "name": "revenue"},
        },
        "operator": "lt",
        "value": 5.0,
    }

    parsed = parse_query(query_dict)

    # Company with 0 revenue should safely return False, not raise ZeroDivisionError
    row_zero_rev = {"symbol": "ZERO", "market_cap": 1000.0, "revenue": 0.0}
    assert evaluate(parsed, row_zero_rev) is False

    # Company with None revenue should safely return False
    row_none_rev = {"symbol": "NONE", "market_cap": 1000.0, "revenue": None}
    assert evaluate(parsed, row_none_rev) is False


def test_formula_condition_nested_math_and_group():
    # Group: ((roe + roce) / 2) > 18.0 AND pe < 30.0
    query_dict = {
        "type": "group",
        "logic": "AND",
        "conditions": [
            {
                "type": "formula_condition",
                "formula": {
                    "type": "binary_formula",
                    "left": {
                        "type": "binary_formula",
                        "left": {"type": "metric", "name": "roe"},
                        "math_op": "add",
                        "right": {"type": "metric", "name": "roce"},
                    },
                    "math_op": "div",
                    "right": {"type": "number", "value": 2.0},
                },
                "operator": "gt",
                "value": 18.0,
            },
            {
                "type": "condition",
                "metric": "pe",
                "operator": "lt",
                "value": 30.0,
            },
        ],
    }

    parsed = parse_query(query_dict)
    assert isinstance(parsed, QueryGroup)

    # Row 1: roe=20, roce=22 -> avg=21 > 18, pe=25 < 30 -> Match
    row_1 = {"symbol": "TCS", "roe": 20.0, "roce": 22.0, "pe": 25.0}
    # Row 2: roe=10, roce=12 -> avg=11 not > 18 -> No match
    row_2 = {"symbol": "SLOW", "roe": 10.0, "roce": 12.0, "pe": 15.0}

    results = run_screen(parsed, [row_1, row_2])
    assert len(results) == 1
    assert results[0]["symbol"] == "TCS"


def test_formula_rejects_unknown_metric():
    query_dict = {
        "type": "formula_condition",
        "formula": {
            "type": "binary_formula",
            "left": {"type": "metric", "name": "evil_nonexistent_metric"},
            "math_op": "div",
            "right": {"type": "metric", "name": "pe"},
        },
        "operator": "gt",
        "value": 1.0,
    }

    with pytest.raises(UnknownMetricError):
        parse_query(query_dict)


if __name__ == "__main__":
    test_formula_condition_parsing_and_evaluation()
    test_formula_condition_safe_division_by_zero()
    test_formula_condition_nested_math_and_group()
    test_formula_rejects_unknown_metric()
    print("ALL 4 FORMULA AST TESTS PASSED CLEANLY!")
