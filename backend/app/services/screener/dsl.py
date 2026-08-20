"""
Screener DSL — Prompt 17 Slice B. Parses text like

    Market Capitalization > 5000 AND Stock PE < 25 AND Return on Equity > 15

into the exact same structured JSON app/services/screener/query.py
already validates, then hands it to that same, unmodified parse_query().
CLAUDE.md Rule 3 is absolute here: this module is a tokeniser -> parser
-> dict, never eval/exec, never string-built SQL, never a regex
substituted into anything executable. A malformed or adversarial input
raises DslParseError -- a clean, catchable exception -- never a crash,
a hang, or code execution.

The DSL's only output is a plain dict. It is NOT itself the trust
boundary: every DSL-parsed query still goes through parse_query() (the
same depth/node caps, the same METRICS whitelist) exactly as a
visual-builder query would, so a bug in this module can make DSL
queries wrongly rejected, never wrongly accepted past the real gate.

Grammar (case-insensitive keywords and metric names):
    query      := or_expr
    or_expr    := and_expr (OR and_expr)*
    and_expr   := unary (AND unary)*
    unary      := "(" or_expr ")" | condition
    condition  := METRIC comparison | METRIC "between" NUMBER "and" NUMBER
    comparison := OP NUMBER
    OP         := ">" | "<" | ">=" | "<=" | "=" | "==" | "!=" | "<>"

Depth/node caps are the same MAX_DEPTH/MAX_NODES query.py already
enforces -- checked again here during parsing (not just deferred to
parse_query() afterward) so a pathological input fails fast in the
tokeniser/parser itself rather than only being caught downstream.
"""

from __future__ import annotations

import re
from dataclasses import dataclass

from app.services.screener.metrics import METRICS
from app.services.screener.query import MAX_DEPTH, MAX_NODES

# --------------------------------------------------------------------------
# Metric aliases -- every metric's own display_name is always a valid
# alias; the extras below are common real synonyms for the ones a user
# is likely to type differently (matched against real financial
# terminology, not invented). Longest-match wins, so more specific
# multi-word aliases never get shadowed by a shorter one.
# --------------------------------------------------------------------------

_EXTRA_ALIASES: dict[str, list[str]] = {
    "market_cap": ["Market Capitalization", "Mcap", "Market Capitalisation"],
    "pe": ["PE", "Stock PE", "Price to Earnings", "Price Earnings Ratio", "P/E Ratio"],
    "ptb": ["PB", "Price to Book", "P/B Ratio", "Price Book Ratio"],
    "roe": ["Return on Equity"],
    "roce": ["Return on Capital Employed"],
    "roa": ["Return on Assets"],
    "roic": ["Return on Invested Capital"],
    "debt_to_equity": ["D/E", "Debt Equity Ratio", "DE Ratio"],
    "eps": ["Earnings Per Share"],
    "rsi_14": ["RSI", "RSI 14"],
    "close": ["Close Price", "Current Price", "Share Price", "Stock Price", "LTP"],
    "sma_50": ["50 Day Moving Average", "50DMA", "50 DMA"],
    "sma_200": ["200 Day Moving Average", "200DMA", "200 DMA"],
    "ema_20": ["20 Day EMA", "20EMA"],
    "ema_50": ["50 Day EMA", "50EMA"],
    "ema_200": ["200 Day EMA", "200EMA"],
    "dividend_yield": ["Div Yield", "Dividend Yield %"],
    "fcf": ["FCF"],
    "piotroski_f_score": ["Piotroski Score", "F Score", "Piotroski"],
    "altman_z_score": ["Altman Z", "Z Score", "Altman Score"],
    "graham_number": ["Graham Value", "Graham Price"],
    "promoter_pct": ["Promoter Stake", "Promoter Holding %"],
    "fii_pct": ["FII", "FII Stake"],
    "dii_pct": ["DII", "DII Stake"],
    "revenue": ["Sales", "Total Revenue"],
    "net_profit": ["PAT", "Profit After Tax", "Net Income"],
    "volume": ["Trading Volume", "Traded Volume"],
    "obv": ["On Balance Volume"],
}


def _build_alias_index() -> dict[str, str]:
    index: dict[str, str] = {}
    for key, metric in METRICS.items():
        index[metric.display_name.lower()] = key
    for key, aliases in _EXTRA_ALIASES.items():
        if key not in METRICS:  # pragma: no cover - defensive, keeps the table honest
            raise ValueError(f"alias table references unknown metric key: {key!r}")
        for alias in aliases:
            index[alias.lower()] = key
    return index


_ALIAS_INDEX = _build_alias_index()
# Longest alias text first, so a greedy scan never matches a short
# alias that's actually a prefix of a longer one (e.g. "RSI" vs
# "RSI (14)" style names -- none collide today, but the ordering makes
# that a non-issue by construction rather than by luck).
_ALIASES_BY_LENGTH = sorted(_ALIAS_INDEX.keys(), key=len, reverse=True)


def get_metric_aliases() -> dict[str, list[str]]:
    """{metric_key: [every real alias, including its own display_name]}
    -- the public read of the alias table built above, for the
    autocomplete endpoint. Never mutate the returned dict; it's built
    fresh each call from the same module-level index."""
    by_metric: dict[str, list[str]] = {}
    for alias, metric_key in _ALIAS_INDEX.items():
        by_metric.setdefault(metric_key, []).append(alias)
    return by_metric


class DslParseError(ValueError):
    """Clean, catchable -- never a crash. Carries a human-readable
    message safe to show back to the user (position + what went
    wrong), never an internal stack trace or raw exception repr."""


_KEYWORDS = {"and", "or", "between"}
_NUMBER_RE = re.compile(r"-?\d+(\.\d+)?")
_TWO_CHAR_OPS = {">=": "gte", "<=": "lte", "!=": "neq", "==": "eq", "<>": "neq"}
_ONE_CHAR_OPS = {">": "gt", "<": "lt", "=": "eq"}


@dataclass(frozen=True)
class _Token:
    kind: str  # "metric" | "op" | "number" | "and" | "or" | "between" | "lparen" | "rparen"
    value: object
    pos: int


def _tokenize(text: str) -> list[_Token]:
    tokens: list[_Token] = []
    i = 0
    n = len(text)
    while i < n:
        ch = text[i]
        if ch.isspace():
            i += 1
            continue
        if ch == "(":
            tokens.append(_Token("lparen", "(", i))
            i += 1
            continue
        if ch == ")":
            tokens.append(_Token("rparen", ")", i))
            i += 1
            continue

        two = text[i : i + 2]
        if two in _TWO_CHAR_OPS:
            tokens.append(_Token("op", _TWO_CHAR_OPS[two], i))
            i += 2
            continue
        if ch in _ONE_CHAR_OPS:
            tokens.append(_Token("op", _ONE_CHAR_OPS[ch], i))
            i += 1
            continue

        num_match = _NUMBER_RE.match(text, i)
        if num_match:
            tokens.append(_Token("number", float(num_match.group()), i))
            i = num_match.end()
            continue

        # Keywords -- whole-word match only (not a prefix of a longer
        # identifier), checked before metric aliases since none of the
        # real alias strings collide with these three reserved words.
        matched_keyword = False
        for kw in _KEYWORDS:
            end = i + len(kw)
            if text[i:end].lower() == kw and (
                end == n or not (text[end].isalnum() or text[end] == "_")
            ):
                tokens.append(_Token(kw, kw, i))
                i = end
                matched_keyword = True
                break
        if matched_keyword:
            continue

        # Metric alias -- greedy longest match, case-insensitive, at
        # this exact position.
        remaining_lower = text[i:].lower()
        matched_alias = False
        for alias in _ALIASES_BY_LENGTH:
            if remaining_lower.startswith(alias):
                # Require a real word boundary after the alias too, so
                # "EPS" doesn't swallow the first three letters of some
                # unrelated longer word.
                end = i + len(alias)
                if end < n and (text[end].isalnum() or text[end] == "_"):
                    continue
                tokens.append(_Token("metric", _ALIAS_INDEX[alias], i))
                i = end
                matched_alias = True
                break
        if matched_alias:
            continue

        raise DslParseError(
            f"Unrecognized text at position {i}: {text[i : i + 20]!r} -- expected a metric "
            "name, operator, number, AND/OR, or parenthesis."
        )

    return tokens


class _Parser:
    def __init__(self, tokens: list[_Token]) -> None:
        self._tokens = tokens
        self._pos = 0
        self._node_count = 0

    def _peek(self) -> _Token | None:
        return self._tokens[self._pos] if self._pos < len(self._tokens) else None

    def _advance(self) -> _Token:
        token = self._peek()
        if token is None:
            raise DslParseError("Unexpected end of query.")
        self._pos += 1
        return token

    def _expect(self, kind: str, what: str) -> _Token:
        token = self._peek()
        if token is None or token.kind != kind:
            got = f"{token.kind} {token.value!r}" if token else "end of query"
            raise DslParseError(f"Expected {what}, got {got}.")
        return self._advance()

    def parse(self) -> dict:
        if not self._tokens:
            raise DslParseError("Query is empty.")
        node = self._or_expr(depth=1)
        if self._peek() is not None:
            extra = self._peek()
            raise DslParseError(f"Unexpected extra input starting at position {extra.pos}.")  # type: ignore[union-attr]
        return node

    def _or_expr(self, depth: int) -> dict:
        conditions = [self._and_expr(depth)]
        while self._peek() is not None and self._peek().kind == "or":  # type: ignore[union-attr]
            self._advance()
            conditions.append(self._and_expr(depth))
        if len(conditions) == 1:
            return conditions[0]
        return self._make_group("OR", conditions, depth)

    def _and_expr(self, depth: int) -> dict:
        conditions = [self._unary(depth)]
        while self._peek() is not None and self._peek().kind == "and":  # type: ignore[union-attr]
            self._advance()
            conditions.append(self._unary(depth))
        if len(conditions) == 1:
            return conditions[0]
        return self._make_group("AND", conditions, depth)

    def _make_group(self, logic: str, conditions: list[dict], depth: int) -> dict:
        if depth > MAX_DEPTH:
            raise DslParseError(f"Query nesting exceeds max depth of {MAX_DEPTH}.")
        self._node_count += 1
        if self._node_count > MAX_NODES:
            raise DslParseError(f"Query has more than {MAX_NODES} nodes.")
        return {"type": "group", "logic": logic, "conditions": conditions}

    def _unary(self, depth: int) -> dict:
        token = self._peek()
        if token is None:
            raise DslParseError("Unexpected end of query.")
        if token.kind == "lparen":
            # Check depth BEFORE recursing, not after building the
            # group on the way back up -- checking only in
            # _make_group() would let Python's own call stack recurse
            # arbitrarily deep first, risking a real RecursionError
            # before this guard ever ran. Confirmed the hard way: an
            # early version of this parser did exactly that and hit a
            # RecursionError on 500 real nested parens. This is the
            # same "iterative check before recursive validation" reason
            # query.py's own module docstring gives for its own
            # equivalent guard.
            if depth + 1 > MAX_DEPTH:
                raise DslParseError(f"Query nesting exceeds max depth of {MAX_DEPTH}.")
            self._advance()
            node = self._or_expr(depth + 1)
            self._expect("rparen", "')'")
            return node
        return self._condition(depth)

    def _condition(self, depth: int) -> dict:
        self._node_count += 1
        if self._node_count > MAX_NODES:
            raise DslParseError(f"Query has more than {MAX_NODES} nodes.")
        metric_token = self._expect("metric", "a metric name")
        metric_key = metric_token.value

        next_token = self._peek()
        if next_token is not None and next_token.kind == "between":
            self._advance()
            low = self._expect("number", "a number after 'between'")
            self._expect("and", "'and' in a 'between ... and ...' clause")
            high = self._expect("number", "a number after 'and'")
            return {
                "type": "condition",
                "metric": metric_key,
                "operator": "between",
                "value": [low.value, high.value],
            }

        op_token = self._expect("op", "a comparison operator (>, <, >=, <=, =, !=)")
        value_token = self._expect("number", "a number after the operator")
        return {
            "type": "condition",
            "metric": metric_key,
            "operator": op_token.value,
            "value": value_token.value,
        }


def parse_dsl(text: str) -> dict:
    """The only entrypoint on user-supplied DSL text. Returns the same
    structured dict shape app/services/screener/query.py's parse_query()
    validates -- callers MUST still run the result through parse_query()
    themselves (see this module's docstring: the DSL is not its own
    trust boundary)."""
    tokens = _tokenize(text)
    return _Parser(tokens).parse()


# --------------------------------------------------------------------------
# Renderer -- structured query dict -> DSL text, for visual -> DSL sync.
# --------------------------------------------------------------------------

_OPERATOR_SYMBOLS = {
    "gt": ">",
    "lt": "<",
    "gte": ">=",
    "lte": "<=",
    "eq": "=",
    "neq": "!=",
}


_MATH_SYMBOLS = {
    "add": "+",
    "sub": "-",
    "mul": "*",
    "div": "/",
}


def _render_formula_operand(op: dict) -> str:
    if op["type"] == "metric":
        metric = METRICS.get(op["name"])
        return metric.display_name if metric is not None else op["name"]
    if op["type"] == "number":
        return _fmt(op["value"])
    if op["type"] == "binary_formula":
        left = _render_formula_operand(op["left"])
        right = _render_formula_operand(op["right"])
        sym = _MATH_SYMBOLS.get(op["math_op"], "+")
        return f"({left} {sym} {right})"
    return ""


def render_dsl(node: dict, *, top_level: bool = True) -> str:
    """The inverse of parse_dsl -- always succeeds for anything
    parse_query() accepted, since it's rendering the same shape that
    was validated, not re-deriving it from scratch. `top_level=True`
    (the default, for the public entrypoint) omits the wrapping
    parentheses a nested group needs -- `A > 1 AND B > 2` at the root,
    not `(A > 1 AND B > 2)`."""
    if node["type"] == "condition":
        metric = METRICS.get(node["metric"])
        name = metric.display_name if metric is not None else node["metric"]
        if node["operator"] == "between":
            low, high = node["value"]
            return f"{name} between {_fmt(low)} and {_fmt(high)}"
        symbol = _OPERATOR_SYMBOLS[node["operator"]]
        return f"{name} {symbol} {_fmt(node['value'])}"

    if node["type"] == "formula_condition":
        formula_str = _render_formula_operand(node["formula"])
        if node["operator"] == "between":
            low, high = node["value"]
            return f"{formula_str} between {_fmt(low)} and {_fmt(high)}"
        symbol = _OPERATOR_SYMBOLS[node["operator"]]
        return f"{formula_str} {symbol} {_fmt(node['value'])}"

    # group
    rendered = [render_dsl(child, top_level=False) for child in node["conditions"]]
    joined = f" {node['logic']} ".join(rendered)
    if len(rendered) == 1 or top_level:
        return joined
    return f"({joined})"


def _fmt(value: float) -> str:
    return str(int(value)) if float(value).is_integer() else str(value)
