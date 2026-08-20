"""
Screener query DSL — structured JSON, validated by Pydantic, never
evaluated as code. CLAUDE.md rule 3: "No eval/exec on any user-influenced
input, ever."

`parse_query()` is the only entrypoint that should ever be called on
user-supplied JSON. It does two passes on purpose, in this order:

1. `_check_raw_depth_and_size` walks the RAW dict/list with an explicit
   stack, not Python recursion, and rejects anything over the depth/node
   limits before Pydantic ever tries to build nested model instances out
   of it. This matters because a naively deep payload (BUILD_PLAN calls
   out "200+ levels" specifically) could hit Pydantic's own recursive
   validation and risk a RecursionError/crash before a depth check
   written *inside* the recursive models would ever run. Checking the
   raw structure iteratively first means a malicious payload is rejected
   cleanly no matter how deep it claims to be.
2. Only after that passes does `QueryGroup.model_validate()` run, which
   is safe once bounded to MAX_DEPTH (well under Python's default
   recursion limit).
"""

from __future__ import annotations

from enum import StrEnum
from typing import Annotated, Any, Literal

from pydantic import BaseModel, Field, TypeAdapter, model_validator

from app.services.screener.metrics import METRICS

MAX_DEPTH = 8
MAX_NODES = 40


class QueryTooComplexError(Exception):
    pass


class UnknownMetricError(Exception):
    pass


class Operator(StrEnum):
    LT = "lt"
    LTE = "lte"
    GT = "gt"
    GTE = "gte"
    EQ = "eq"
    NEQ = "neq"
    BETWEEN = "between"


class MathOperator(StrEnum):
    ADD = "add"
    SUB = "sub"
    MUL = "mul"
    DIV = "div"


class MetricOperand(BaseModel):
    type: Literal["metric"] = "metric"
    name: str

    @model_validator(mode="after")
    def _validate_metric(self) -> MetricOperand:
        if self.name not in METRICS:
            raise UnknownMetricError(f"Unknown metric: {self.name!r}")
        return self


class NumberOperand(BaseModel):
    type: Literal["number"] = "number"
    value: float


class BinaryFormula(BaseModel):
    type: Literal["binary_formula"] = "binary_formula"
    left: FormulaOperand
    math_op: MathOperator
    right: FormulaOperand


FormulaOperand = Annotated[
    MetricOperand | NumberOperand | BinaryFormula,
    Field(discriminator="type"),
]


class FormulaCondition(BaseModel):
    type: Literal["formula_condition"] = "formula_condition"
    formula: BinaryFormula
    operator: Operator
    value: float | list[float]

    @model_validator(mode="after")
    def _validate(self) -> FormulaCondition:
        if self.operator == Operator.BETWEEN:
            if not isinstance(self.value, list) or len(self.value) != 2:
                raise ValueError("'between' requires exactly two values [low, high]")
            if self.value[0] > self.value[1]:
                raise ValueError("'between' low value must not exceed high value")
        elif isinstance(self.value, list):
            raise ValueError(f"operator {self.operator} does not accept a list value")
        return self


class Condition(BaseModel):
    type: Literal["condition"] = "condition"
    metric: str
    operator: Operator
    value: float | list[float]

    @model_validator(mode="after")
    def _validate(self) -> Condition:
        if self.metric not in METRICS:
            raise UnknownMetricError(f"Unknown metric: {self.metric!r}")
        if self.operator == Operator.BETWEEN:
            if not isinstance(self.value, list) or len(self.value) != 2:
                raise ValueError("'between' requires exactly two values [low, high]")
            if self.value[0] > self.value[1]:
                raise ValueError("'between' low value must not exceed high value")
        elif isinstance(self.value, list):
            raise ValueError(f"operator {self.operator} does not accept a list value")
        return self


class QueryGroup(BaseModel):
    type: Literal["group"] = "group"
    logic: Literal["AND", "OR"]
    conditions: list[QueryNode]

    @model_validator(mode="after")
    def _non_empty(self) -> QueryGroup:
        if not self.conditions:
            raise ValueError("group must have at least one condition")
        return self


QueryNode = Annotated[Condition | FormulaCondition | QueryGroup, Field(discriminator="type")]
BinaryFormula.model_rebuild()
FormulaCondition.model_rebuild()
QueryGroup.model_rebuild()
# Parameterised, so parse_query's declared return type is real rather
# than an unchecked Any escaping from validate_python.
_QUERY_NODE_ADAPTER: TypeAdapter[QueryNode] = TypeAdapter(QueryNode)


def _check_raw_depth_and_size(node: Any) -> None:
    """Iterative, not recursive — safe against arbitrarily deep
    adversarial input. See module docstring."""
    if not isinstance(node, dict):
        raise ValueError("query node must be an object")

    stack: list[tuple[Any, int]] = [(node, 1)]
    node_count = 0
    while stack:
        current, depth = stack.pop()
        node_count += 1

        if depth > MAX_DEPTH:
            raise QueryTooComplexError(f"query nesting exceeds max depth of {MAX_DEPTH}")
        if node_count > MAX_NODES:
            raise QueryTooComplexError(f"query has more than {MAX_NODES} nodes")

        if not isinstance(current, dict):
            raise ValueError("every query node must be an object")

        node_type = current.get("type")
        if node_type == "group":
            children = current.get("conditions")
            if not isinstance(children, list):
                raise ValueError("group 'conditions' must be a list")
            for child in children:
                stack.append((child, depth + 1))
        elif node_type == "condition":
            continue
        elif node_type == "formula_condition":
            formula = current.get("formula")
            if isinstance(formula, dict):
                stack.append((formula, depth + 1))
        elif node_type == "binary_formula":
            left = current.get("left")
            right = current.get("right")
            if isinstance(left, dict):
                stack.append((left, depth + 1))
            if isinstance(right, dict):
                stack.append((right, depth + 1))
        elif node_type in ("metric", "number"):
            continue
        else:
            raise ValueError(f"unknown node type: {node_type!r}")


def parse_query(raw: dict) -> QueryNode:
    """The only function that should ever be called on user-supplied
    screener query JSON. Raises QueryTooComplexError, UnknownMetricError,
    or pydantic.ValidationError — all clean, catchable exceptions, never
    a crash or hang regardless of how the input is malformed."""
    _check_raw_depth_and_size(raw)
    return _QUERY_NODE_ADAPTER.validate_python(raw)
