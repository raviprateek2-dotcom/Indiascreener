"""
Alerts -- BUILD_PLAN.md Prompt 7.

Two non-negotiables shape this module.

**Rule 3, no eval/exec.** Alert conditions are user-authored and stored
as JSON, which makes them the second user-influenced expression surface
in the product after the screener query DSL. They reuse that DSL's
whitelisted machinery rather than inventing a second one: the same
`Operator` enum, the same `METRICS` registry, the same "unknown metric
raises rather than silently returns None" behaviour. A second bespoke
interpreter would be a second thing to get wrong.

**Rule 7, per-user isolation at the query level.** `AlertTrigger` carries
only `alert_id`, not `user_id` -- so trigger history *must* be reached by
joining through `Alert` and filtering on the owner there. Filtering by
`alert_id` alone would serve one user's history to anyone holding the
id. Every function here takes `user_id` and applies it in the query, not
after fetching.

Corporate-action conditions are a separate condition type rather than a
metric, because they're about a *date approaching*, not a value crossing
a threshold -- squeezing them into the numeric DSL would have meant
inventing a synthetic "days until ex-dividend" metric that only exists
for alerts and would then leak into the screener's metric list.
"""

from __future__ import annotations

import datetime as dt
import uuid as uuid_module
from typing import Literal

from pydantic import BaseModel, ValidationError, model_validator
from sqlalchemy.orm import Session

from app.models.core import Company
from app.models.market_data import CorporateAction
from app.models.users import Account, Alert, AlertTrigger
from app.services.screener.metrics import METRICS
from app.services.screener.query import Operator, UnknownMetricError

# How far ahead a corporate-action alert may look. Bounded because an
# unbounded window would fire constantly and stop being a signal.
MAX_DAYS_BEFORE = 90
TRIGGER_HISTORY_LIMIT = 50

# A ceiling per user, not a paywall tier -- every alert is work the
# evaluation job does on every run, so an unbounded count is a way for
# one account to degrade the job for everyone.
MAX_ALERTS_PER_USER = 100


class InvalidConditionError(ValueError):
    """Raised for a condition that isn't in the whitelisted shape."""


class UnknownSymbolError(ValueError):
    """Raised when an alert names a company we don't track."""


class AlertLimitError(ValueError):
    """Raised when a user is already at MAX_ALERTS_PER_USER."""


class MetricCondition(BaseModel):
    """A value crossing a threshold, e.g. close < 1000 or rsi_14 > 70."""

    type: Literal["metric"] = "metric"
    metric: str
    operator: Operator
    value: float | list[float]

    @model_validator(mode="after")
    def _validate(self) -> MetricCondition:
        # Same registry the screener uses -- one whitelist, not two.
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


class CorporateActionCondition(BaseModel):
    """
    A dated event approaching, e.g. "3 days before an ex-dividend date".

    `action_type` is matched case-insensitively against the stored type
    rather than constrained to an enum: the vendor's vocabulary is its
    own ("Dividend", "Split", "Bonus", and variants), and hardcoding an
    enum here would silently stop matching when it changes.
    """

    type: Literal["corporate_action"] = "corporate_action"
    action_type: str
    days_before: int

    @model_validator(mode="after")
    def _validate(self) -> CorporateActionCondition:
        if not self.action_type.strip():
            raise ValueError("action_type must not be empty")
        if not 0 <= self.days_before <= MAX_DAYS_BEFORE:
            raise ValueError(f"days_before must be between 0 and {MAX_DAYS_BEFORE}")
        return self


AlertCondition = MetricCondition | CorporateActionCondition


def parse_condition(raw: dict) -> AlertCondition:
    """
    Structured parse into one of two known shapes. Anything else raises.
    No eval, no dynamic attribute lookup, no string-built SQL.
    """
    if not isinstance(raw, dict):
        raise InvalidConditionError("Condition must be an object")

    kind = raw.get("type")
    try:
        if kind == "metric":
            return MetricCondition(**raw)
        if kind == "corporate_action":
            return CorporateActionCondition(**raw)
    except (ValidationError, UnknownMetricError, ValueError) as exc:
        raise InvalidConditionError(str(exc)) from exc

    raise InvalidConditionError(
        f"Unknown condition type {kind!r}; expected 'metric' or 'corporate_action'"
    )


def _compare(value: float, operator: Operator, target: float | list[float]) -> bool:
    """Explicit branches, never a lookup table of callables built from input."""
    if operator == Operator.BETWEEN:
        low, high = target  # type: ignore[misc]  # validated as a 2-list
        return low <= value <= high
    assert not isinstance(target, list)
    if operator == Operator.LT:
        return value < target
    if operator == Operator.LTE:
        return value <= target
    if operator == Operator.GT:
        return value > target
    if operator == Operator.GTE:
        return value >= target
    if operator == Operator.EQ:
        return value == target
    return value != target


def evaluate_metric_condition(condition: MetricCondition, row: dict) -> bool | None:
    """
    None when the metric has no value for this company -- distinct from
    False. An alert must not fire *or* be silently marked "not met" on
    missing data; the caller decides, and it never counts as a trigger.
    """
    value = row.get(METRICS[condition.metric].snapshot_field)
    if not isinstance(value, int | float):
        return None
    return _compare(float(value), condition.operator, condition.value)


def evaluate_corporate_action_condition(
    db: Session,
    condition: CorporateActionCondition,
    symbol: str,
    today: dt.date | None = None,
) -> dt.date | None:
    """
    Returns the action date if one falls inside the window, else None.

    The window is [today, today + days_before] -- forward-looking only.
    A past action is not "approaching", and firing on one would be
    telling a user about something they can no longer act on.
    """
    today = today or dt.date.today()
    horizon = today + dt.timedelta(days=condition.days_before)

    row = (
        db.query(CorporateAction)
        .filter(
            CorporateAction.symbol == symbol,
            CorporateAction.action_date >= today,
            CorporateAction.action_date <= horizon,
            CorporateAction.type.ilike(condition.action_type),
        )
        .order_by(CorporateAction.action_date.asc())
        .first()
    )
    return row.action_date if row else None


# --------------------------------------------------------------------------
# Edge triggering
# --------------------------------------------------------------------------
#
# An alert fires when its condition *becomes* met, not while it stays met.
# `close < 1000` is true every day until the price recovers; notifying
# daily for that would turn alerts into noise, which is the opposite of
# the retention posture BUILD_PLAN asks for.
#
# `Alert.last_state_key` stores what the alert last evaluated to. Text
# rather than a boolean because the two condition types need different
# keys: a metric condition is simply met or not, while a corporate-action
# condition is keyed on the action *date*, so a second dividend whose
# window overlaps the first still reads as a distinct event rather than
# one continuously-true state that never re-fires.

NOT_MET = "not_met"
MET = "met"


class Evaluation(BaseModel):
    """
    What one alert evaluates to right now.

    `key` is None when the condition could not be evaluated at all --
    missing price, no snapshot row. That is deliberately distinct from
    NOT_MET, and it is *not* written to `last_state_key`: overwriting a
    known state with "unknown" would make the next successful evaluation
    look like a transition and fire a duplicate notification for
    something that never changed.
    """

    key: str | None
    snapshot_value: str | None = None


def evaluate_alert(
    db: Session,
    condition: AlertCondition,
    symbol: str,
    row: dict | None,
    today: dt.date | None = None,
) -> Evaluation:
    if isinstance(condition, MetricCondition):
        if row is None:
            return Evaluation(key=None)
        met = evaluate_metric_condition(condition, row)
        if met is None:
            return Evaluation(key=None)
        value = row.get(METRICS[condition.metric].snapshot_field)
        return Evaluation(key=MET if met else NOT_MET, snapshot_value=str(value))

    action_date = evaluate_corporate_action_condition(db, condition, symbol, today=today)
    if action_date is None:
        return Evaluation(key=NOT_MET)
    # Keyed on the date, so consecutive actions are separate events.
    return Evaluation(key=f"ca:{action_date.isoformat()}", snapshot_value=action_date.isoformat())


def should_fire(previous_key: str | None, evaluation: Evaluation) -> bool:
    """
    Fire only on a transition *into* a met state.

    Unevaluable (`key is None`) never fires. NOT_MET never fires. A met
    key identical to the stored one means the condition has simply
    remained true since the last notification.
    """
    if evaluation.key is None or evaluation.key == NOT_MET:
        return False
    return evaluation.key != previous_key


def apply_evaluation(
    db: Session, alert: Alert, evaluation: Evaluation, now: dt.datetime | None = None
) -> bool:
    """
    Record the outcome and report whether it fired. Does not commit --
    the caller batches a whole run into one transaction.
    """
    if evaluation.key is None:
        # Leave last_state_key untouched. See Evaluation's docstring.
        return False

    fired = should_fire(alert.last_state_key, evaluation)
    alert.last_state_key = evaluation.key

    if fired:
        now = now or dt.datetime.now(dt.UTC)
        alert.last_triggered_at = now
        db.add(
            AlertTrigger(
                alert_id=alert.id,
                triggered_at=now,
                snapshot_value=evaluation.snapshot_value,
            )
        )
    return fired


def alerts_for_evaluation(db: Session) -> list[tuple[Alert, Account]]:
    """
    Every alert belonging to a live account, paired with its owner.

    Joined rather than fetched per-alert so the evaluation job can group
    a user's fired alerts into one notification without a second query
    per row. Inactive accounts are excluded here rather than in the job:
    a deleted user's alerts must stop evaluating, and putting that filter
    in the data-access layer means a future second caller inherits it.
    """
    rows = (
        db.query(Alert, Account)
        .join(Account, Account.id == Alert.user_id)
        .filter(Account.is_active.is_(True))
        .order_by(Alert.user_id, Alert.symbol)
        .all()
    )
    # Unpacked rather than returned as-is: a two-entity query yields Row
    # objects, which behave like tuples but aren't them.
    return [(alert, account) for alert, account in rows]


# Read as English in an email subject line, not as DSL tokens: "P/E
# below 20" rather than "pe lt 20". The operator vocabulary is the
# screener's, but its rendering is a presentation concern and belongs
# with the thing that presents it.
_OPERATOR_WORDS: dict[Operator, str] = {
    Operator.LT: "below",
    Operator.LTE: "at or below",
    Operator.GT: "above",
    Operator.GTE: "at or above",
    Operator.EQ: "equal to",
    Operator.NEQ: "not equal to",
    Operator.BETWEEN: "between",
}


def _with_unit(value: float, unit: str) -> str:
    if unit == "₹":
        return f"₹{value:,g}"
    return f"{value:,g} {unit}".strip()


def describe_condition(condition: AlertCondition, symbol: str) -> str:
    """
    A plain-language restatement of what the user asked to be told.

    Deliberately descriptive, never directive: "TCS: Price below ₹1,000",
    never "TCS is a buy". An alert notification is the surface where
    advice-shaped language would be easiest to slip into and hardest to
    notice, so the wording is generated from the condition rather than
    written per-alert.
    """
    if isinstance(condition, MetricCondition):
        metric = METRICS[condition.metric]
        word = _OPERATOR_WORDS[condition.operator]
        if isinstance(condition.value, list):
            target = (
                f"{_with_unit(condition.value[0], metric.unit)} and "
                f"{_with_unit(condition.value[1], metric.unit)}"
            )
        else:
            target = _with_unit(condition.value, metric.unit)
        return f"{symbol}: {metric.display_name} {word} {target}"

    if condition.days_before == 0:
        return f"{symbol}: {condition.action_type} today"
    return f"{symbol}: {condition.action_type} within {condition.days_before} days"


def list_alerts(db: Session, user_id: uuid_module.UUID) -> list[dict]:
    """Every alert for one user. Filtered by user_id in the query."""
    rows = db.query(Alert).filter(Alert.user_id == user_id).order_by(Alert.symbol.asc()).all()
    return [
        {
            "id": str(row.id),
            "symbol": row.symbol,
            "condition": row.condition_json,
            "notify_email": row.notify_email,
            "last_triggered_at": (
                row.last_triggered_at.isoformat() if row.last_triggered_at else None
            ),
        }
        for row in rows
    ]


def list_trigger_history(
    db: Session,
    user_id: uuid_module.UUID,
    alert_id: uuid_module.UUID,
    limit: int = TRIGGER_HISTORY_LIMIT,
) -> list[dict] | None:
    """
    Trigger history for one alert, newest first. None if the alert
    doesn't exist *or* isn't this user's -- deliberately the same answer,
    so the endpoint can't be used to probe which alert ids exist.

    **The join is the security boundary.** AlertTrigger has no user_id,
    so this filters through Alert.user_id rather than by alert_id alone.
    BUILD_PLAN asks for retained history, not just last-triggered, which
    means this endpoint exists and therefore has to be safe.
    """
    owns = db.query(Alert.id).filter(Alert.id == alert_id, Alert.user_id == user_id).first()
    if owns is None:
        return None

    rows = (
        db.query(AlertTrigger)
        .join(Alert, Alert.id == AlertTrigger.alert_id)
        .filter(AlertTrigger.alert_id == alert_id, Alert.user_id == user_id)
        .order_by(AlertTrigger.triggered_at.desc())
        .limit(limit)
        .all()
    )
    return [
        {
            "triggered_at": row.triggered_at.isoformat(),
            "snapshot_value": row.snapshot_value,
        }
        for row in rows
    ]


def create_alert(
    db: Session,
    user_id: uuid_module.UUID,
    symbol: str,
    raw_condition: dict,
    notify_email: bool = False,
) -> dict:
    """
    Validates everything before storing. Nothing invalid reaches the DB.

    The symbol check is not decoration: `alerts.symbol` is a foreign key
    to `core.companies.symbol`, so an unknown symbol would otherwise
    surface as an IntegrityError at commit -- a 500, and a session left
    needing a rollback -- instead of a 404 the caller can act on.
    """
    parse_condition(raw_condition)  # raises InvalidConditionError

    normalised = symbol.upper()
    if db.query(Company.symbol).filter(Company.symbol == normalised).first() is None:
        raise UnknownSymbolError(f"Unknown symbol: {normalised!r}")

    existing = db.query(Alert.id).filter(Alert.user_id == user_id).count()
    if existing >= MAX_ALERTS_PER_USER:
        raise AlertLimitError(f"At the limit of {MAX_ALERTS_PER_USER} alerts")

    alert = Alert(
        user_id=user_id,
        symbol=normalised,
        condition_json=raw_condition,
        notify_email=notify_email,
    )
    db.add(alert)
    db.commit()
    return {
        "id": str(alert.id),
        "symbol": alert.symbol,
        "condition": alert.condition_json,
        "notify_email": alert.notify_email,
        "last_triggered_at": None,
    }


def delete_alert(db: Session, user_id: uuid_module.UUID, alert_id: uuid_module.UUID) -> bool:
    """
    False when the alert doesn't exist or belongs to someone else --
    again the same answer for both, and the delete itself is filtered by
    user_id so a mismatched owner deletes nothing.
    """
    deleted = (
        db.query(Alert)
        .filter(Alert.id == alert_id, Alert.user_id == user_id)
        .delete(synchronize_session=False)
    )
    db.commit()
    return deleted > 0
