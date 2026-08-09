"""
Prompt 18c -- editable key-metrics header.

`Account.key_metrics` (nullable JSONB list of metric keys) is the one
piece of new persisted state. Every read/write of it funnels through
this module so validation only lives in one place:

- Never trust a stored or incoming list of metric names at face value --
  they're validated against `screener.metrics.METRICS`, the same
  whitelist the screener query evaluator itself is bounded by (CLAUDE.md
  rule 3's spirit: user-influenced input that selects which stored field
  gets read must be checked against a known-safe set, not passed through).
- NULL on the account means "no preference set yet" -> the platform
  default (DEFAULT_KEY_METRICS in company_detail.py), not an empty
  header. A user who has never opened the picker sees the same ratios
  as everyone else.

Tier gating (BUILD_PLAN_V2: "Free tier gets the default set, Pro gets
customisation") is explicitly NOT implemented here -- Prompt 21, which
would add any notion of a tier to Account, hasn't landed. Every
authenticated user can customise today. This is a real, working
customisation feature, not a stubbed-out placeholder waiting on Prompt
21; the tier boundary is just a future restriction to layer on top of
it, noted here so it isn't silently forgotten.
"""

from __future__ import annotations

from app.models.users import Account
from app.services.screener.metrics import METRICS

MIN_KEY_METRICS = 1
MAX_KEY_METRICS = 12


class InvalidKeyMetricsError(Exception):
    """Raised for an unknown metric key or a count outside the allowed
    range -- surfaced as a 400 by the router, not a generic 500."""


def resolve_key_metrics(user: Account | None, default: list[str]) -> list[str]:
    """The list to actually render: the user's stored preference if
    they have one and are logged in, else `default` (the platform
    default, DEFAULT_KEY_METRICS). Deliberately re-validates a stored
    list against the current METRICS registry rather than trusting it
    unconditionally -- a metric retired since the user picked it (there
    is no such case yet, but Slice A's registry has already grown once)
    would otherwise silently reach evaluator-adjacent code with a stale
    key. Falls back to `default` wholesale if nothing stored survives
    validation, rather than rendering a partial, silently-shrunk list."""
    if user is None or user.key_metrics is None:
        return default
    valid = [m for m in user.key_metrics if m in METRICS]
    return valid if valid else default


def set_key_metrics(user: Account, metric_keys: list[str]) -> list[str]:
    """Validates and persists a new selection for `user`. Raises
    InvalidKeyMetricsError (never silently drops or truncates) on an
    unknown metric key or a count outside [MIN_KEY_METRICS,
    MAX_KEY_METRICS] -- a picker built against the real registry
    (GET /account/key-metrics's `available`) should never be able to
    trigger this in practice, but the server is the trust boundary, not
    the picker UI. Order is preserved (the header renders in the order
    chosen), and duplicates are rejected outright rather than silently
    deduped, since a caller sending duplicates is already off the path
    the real UI takes."""
    if not (MIN_KEY_METRICS <= len(metric_keys) <= MAX_KEY_METRICS):
        raise InvalidKeyMetricsError(
            f"Select between {MIN_KEY_METRICS} and {MAX_KEY_METRICS} metrics, "
            f"got {len(metric_keys)}."
        )
    if len(set(metric_keys)) != len(metric_keys):
        raise InvalidKeyMetricsError("Duplicate metrics in selection.")
    unknown = [m for m in metric_keys if m not in METRICS]
    if unknown:
        raise InvalidKeyMetricsError(f"Unknown metric key(s): {', '.join(unknown)}.")
    user.key_metrics = metric_keys
    return metric_keys
