"""
Screener query DSL — per BUILD_PLAN.md Prompt 4's explicit verify
requirements: "a deeply nested query is rejected cleanly. An unknown
metric name is rejected cleanly." CLAUDE.md rule 3: no eval/exec ever.
"""

from __future__ import annotations

import pytest
from pydantic import ValidationError

from app.services.screener.query import (
    MAX_DEPTH,
    MAX_NODES,
    QueryTooComplexError,
    UnknownMetricError,
    parse_query,
)


def test_simple_condition_parses() -> None:
    query = parse_query({"type": "condition", "metric": "pe", "operator": "lt", "value": 20})
    assert query.metric == "pe"


def test_group_with_conditions_parses() -> None:
    raw = {
        "type": "group",
        "logic": "AND",
        "conditions": [
            {"type": "condition", "metric": "roe", "operator": "gte", "value": 15},
            {"type": "condition", "metric": "debt_to_equity", "operator": "lt", "value": 0.5},
        ],
    }
    query = parse_query(raw)
    assert query.logic == "AND"
    assert len(query.conditions) == 2


def test_unknown_metric_rejected_cleanly() -> None:
    raw = {"type": "condition", "metric": "totally_made_up_metric", "operator": "lt", "value": 1}
    with pytest.raises((UnknownMetricError, ValidationError)):
        parse_query(raw)


def test_deeply_nested_query_rejected_cleanly() -> None:
    """BUILD_PLAN calls out '200+ levels' specifically. Builds a
    genuinely 250-deep structure and confirms it's rejected with a clean
    exception, not a crash/hang/RecursionError."""

    def _build_nested(depth: int) -> dict:
        node = {"type": "condition", "metric": "pe", "operator": "lt", "value": 1}
        for _ in range(depth):
            node = {"type": "group", "logic": "AND", "conditions": [node]}
        return node

    deeply_nested = _build_nested(250)
    with pytest.raises(QueryTooComplexError):
        parse_query(deeply_nested)


def test_query_at_max_depth_is_allowed() -> None:
    def _build_nested(depth: int) -> dict:
        node = {"type": "condition", "metric": "pe", "operator": "lt", "value": 1}
        for _ in range(depth):
            node = {"type": "group", "logic": "AND", "conditions": [node]}
        return node

    # MAX_DEPTH counts from the root (depth=1), so this should just fit.
    query = parse_query(_build_nested(MAX_DEPTH - 1))
    assert query is not None


def test_too_many_nodes_rejected_even_if_shallow() -> None:
    # Wide, not deep — MAX_NODES should catch this independent of depth.
    conditions = [
        {"type": "condition", "metric": "pe", "operator": "lt", "value": i}
        for i in range(MAX_NODES + 10)
    ]
    raw = {"type": "group", "logic": "OR", "conditions": conditions}
    with pytest.raises(QueryTooComplexError):
        parse_query(raw)


def test_between_requires_exactly_two_values() -> None:
    raw = {"type": "condition", "metric": "pe", "operator": "between", "value": [10]}
    with pytest.raises(ValidationError):
        parse_query(raw)


def test_between_low_must_not_exceed_high() -> None:
    raw = {"type": "condition", "metric": "pe", "operator": "between", "value": [30, 10]}
    with pytest.raises(ValidationError):
        parse_query(raw)


def test_non_between_operator_rejects_list_value() -> None:
    raw = {"type": "condition", "metric": "pe", "operator": "lt", "value": [10, 20]}
    with pytest.raises(ValidationError):
        parse_query(raw)


def test_empty_group_rejected() -> None:
    raw = {"type": "group", "logic": "AND", "conditions": []}
    with pytest.raises(ValidationError):
        parse_query(raw)


def test_unknown_node_type_rejected() -> None:
    raw = {"type": "something_else"}
    with pytest.raises(ValueError):
        parse_query(raw)


def test_malformed_non_dict_input_rejected() -> None:
    with pytest.raises(ValueError):
        parse_query("not a dict")  # type: ignore[arg-type]
