"""
The screener query evaluator — a plain tree-walking interpreter over an
in-memory dict, nothing else. No eval/exec, no dynamic SQL construction,
no getattr-by-string-name on anything. CLAUDE.md rule 3.

Deliberately operates on the cached per-company snapshot (see
snapshot.py), not the database directly — with only ~250 companies in
the whole universe, filtering in Python over a small in-memory list is
simpler and more auditable than building a dynamic SQL WHERE clause from
user input would be, and sidesteps that entire class of risk rather than
carefully guarding against it.
"""

from __future__ import annotations

from typing import Any

from app.services.screener.metrics import METRICS
from app.services.screener.query import (
    BinaryFormula,
    Condition,
    FormulaCondition,
    MathOperator,
    MetricOperand,
    NumberOperand,
    Operator,
    QueryGroup,
    QueryNode,
)


def evaluate(node: QueryNode, row: dict) -> bool:
    if isinstance(node, QueryGroup):
        if node.logic == "AND":
            return all(evaluate(child, row) for child in node.conditions)
        return any(evaluate(child, row) for child in node.conditions)

    if isinstance(node, FormulaCondition):
        return _evaluate_formula_condition(node, row)

    return _evaluate_condition(node, row)


def _evaluate_operand(operand: Any, row: dict) -> float | None:
    if isinstance(operand, MetricOperand):
        metric_def = METRICS.get(operand.name)
        if metric_def is None:
            return None
        val = row.get(metric_def.snapshot_field)
        return float(val) if val is not None else None
    if isinstance(operand, NumberOperand):
        return float(operand.value)
    if isinstance(operand, BinaryFormula):
        return _evaluate_binary_formula(operand, row)
    return None


def _evaluate_binary_formula(formula: BinaryFormula, row: dict) -> float | None:
    left_val = _evaluate_operand(formula.left, row)
    right_val = _evaluate_operand(formula.right, row)
    if left_val is None or right_val is None:
        return None

    op = formula.math_op
    if op == MathOperator.ADD:
        return left_val + right_val
    if op == MathOperator.SUB:
        return left_val - right_val
    if op == MathOperator.MUL:
        return left_val * right_val
    if op == MathOperator.DIV:
        if right_val == 0:
            return None  # division by zero safe avoidance
        return left_val / right_val

    return None


def _evaluate_formula_condition(node: FormulaCondition, row: dict) -> bool:
    calc_value = _evaluate_binary_formula(node.formula, row)
    if calc_value is None:
        return False

    op = node.operator
    value = node.value

    if op == Operator.LT:
        return bool(calc_value < value)
    if op == Operator.LTE:
        return bool(calc_value <= value)
    if op == Operator.GT:
        return bool(calc_value > value)
    if op == Operator.GTE:
        return bool(calc_value >= value)
    if op == Operator.EQ:
        return bool(calc_value == value)
    if op == Operator.NEQ:
        return bool(calc_value != value)
    if op == Operator.BETWEEN:
        lo, hi = value  # type: ignore[misc]
        return bool(lo <= calc_value <= hi)

    raise AssertionError(f"unhandled operator: {op}")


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


def diagnose_empty_query(query: QueryNode, rows: list[dict]) -> dict | None:
    """Prompt 17 Slice D -- for a flat AND-group of plain conditions
    that matched nothing, finds which single condition is most
    responsible (removing it alone unlocks the most rows) and suggests
    a real, data-derived loosened threshold, not an arbitrary
    percentage bump.

    Only handles the case this can answer honestly: an AND-group of
    plain conditions, no nested groups, no OR logic. A nested group or
    an OR-combined query doesn't have one single "binding" filter in
    the same sense -- returns None rather than guessing at one.
    """
    if not isinstance(query, QueryGroup) or query.logic != "AND":
        return None
    if len(query.conditions) < 2:
        return None  # nothing to compare against -- one condition IS the whole query
    conditions = [c for c in query.conditions if isinstance(c, Condition)]
    if len(conditions) != len(query.conditions):
        return None  # a nested group among the conditions -- see docstring

    best_condition: Condition | None = None
    best_unlocked = 0
    for i, candidate in enumerate(conditions):
        remaining = conditions[:i] + conditions[i + 1 :]
        sub_query = QueryGroup(logic="AND", conditions=remaining)
        unlocked = len(run_screen(sub_query, rows))
        if unlocked > best_unlocked:
            best_condition, best_unlocked = candidate, unlocked

    if best_condition is None:
        return None  # removing any single filter still yields nothing

    metric_def = METRICS.get(best_condition.metric)
    display_name = metric_def.display_name if metric_def else best_condition.metric
    snapshot_field = metric_def.snapshot_field if metric_def else best_condition.metric
    real_values = sorted(row[snapshot_field] for row in rows if row.get(snapshot_field) is not None)

    suggestion: dict = {
        "binding_metric": best_condition.metric,
        "binding_display_name": display_name,
        "would_match": best_unlocked,
    }

    # A real, data-derived suggested threshold -- the value at whichever
    # percentile of the ACTUAL current data would let roughly a quarter
    # of real companies through, not an arbitrary "widen by 10%" guess
    # that could still match nothing if the data doesn't sit near the
    # original threshold at all.
    if real_values and best_condition.operator in (Operator.GT, Operator.GTE):
        idx = min(int(len(real_values) * 0.25), len(real_values) - 1)
        suggestion["suggested_value"] = real_values[idx]
    elif real_values and best_condition.operator in (Operator.LT, Operator.LTE):
        idx = min(int(len(real_values) * 0.75), len(real_values) - 1)
        suggestion["suggested_value"] = real_values[idx]

    return suggestion
