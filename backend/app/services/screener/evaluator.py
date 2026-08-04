"""
The screener query evaluator — a plain tree-walking interpreter over an
in-memory dict, nothing else. No eval/exec, no dynamic SQL construction,
no getattr-by-string-name on anything. CLAUDE.md rule 3.

Deliberately operates on the cached per-company snapshot (see
snapshot.py), not the database directly — with only ~100 companies in
the whole universe, filtering in Python over a small in-memory list is
simpler and more auditable than building a dynamic SQL WHERE clause from
user input would be, and sidesteps that entire class of risk rather than
carefully guarding against it.
"""

from __future__ import annotations

from app.services.screener.metrics import METRICS
from app.services.screener.query import Condition, Operator, QueryGroup, QueryNode


def evaluate(node: QueryNode, row: dict) -> bool:
    if isinstance(node, QueryGroup):
        if node.logic == "AND":
            return all(evaluate(child, row) for child in node.conditions)
        return any(evaluate(child, row) for child in node.conditions)

    return _evaluate_condition(node, row)


def _evaluate_condition(node: Condition, row: dict) -> bool:
    # node.metric is guaranteed present in METRICS by Condition's own
    # validator — re-checked here anyway as defense-in-depth rather than
    # trusting a single validation point.
    metric_def = METRICS.get(node.metric)
    if metric_def is None:
        return False

    row_value = row.get(metric_def.snapshot_field)
    if row_value is None:
        # Missing data for this company never matches a filter — it's
        # excluded from results, not a crash and not a false match.
        return False

    op = node.operator
    value = node.value

    if op == Operator.LT:
        return bool(row_value < value)
    if op == Operator.LTE:
        return bool(row_value <= value)
    if op == Operator.GT:
        return bool(row_value > value)
    if op == Operator.GTE:
        return bool(row_value >= value)
    if op == Operator.EQ:
        return bool(row_value == value)
    if op == Operator.NEQ:
        return bool(row_value != value)
    if op == Operator.BETWEEN:
        # Condition's validator guarantees a 2-element list for BETWEEN.
        # That is a cross-field invariant Pydantic enforces and the type
        # system cannot express, so it is asserted here rather than
        # re-checked -- same treatment as alerts.py::_compare.
        lo, hi = value  # type: ignore[misc]
        return bool(lo <= row_value <= hi)

    # Unreachable: Operator is an exhaustive enum and every member is
    # handled above. Explicit rather than silently falling through.
    raise AssertionError(f"unhandled operator: {op}")


def run_screen(query: QueryNode, rows: list[dict]) -> list[dict]:
    return [row for row in rows if evaluate(query, row)]
