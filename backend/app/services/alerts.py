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

Prompt 20 (free channels only -- WhatsApp/Telegram are blocked on a real
unit-economics model, Prompt 15d, which doesn't exist yet; see
PROJECT_STATUS.md) adds three more condition types: `technical_signal`
(wraps app.services.screener.technical_scanners' existing predicates),
`screener_trigger` (a saved screen gaining a new match -- see
`diff_screen_matches`, whose baseline lives on `Screen`, not `Alert`,
since a screen's match set is a property of the screen against the
shared snapshot, not of who's watching it), and `shareholding_change`
(a ratcheted-baseline delta on ShareholdingPattern fields, which are
already present on every snapshot row -- see snapshot.py Slice A).

**Record vs. notify.** `apply_evaluation` still records every genuine
edge-trigger as an `AlertTrigger` (accurate history -- an alert's own
trigger page should show it really did cross again). A separate
decision, `should_notify`, governs whether that trigger *also* produces
a message on any channel: evaluation is once-daily, so same-day
flooding can't happen mechanically, but a condition re-crossing "met"
every few days near a threshold would re-notify every single time under
plain edge-triggering, which is real noise. `should_notify` is a pure
function (no DB) so the cooldown/backoff math is directly unit-testable
against a simulated multi-day flap, not just asserted against a loose
upper bound.
"""

from __future__ import annotations

import datetime as dt
import uuid as uuid_module
from typing import Literal

from pydantic import BaseModel, ValidationError, model_validator
from sqlalchemy.orm import Session

from app.models.core import Company
from app.models.market_data import CorporateAction
from app.models.users import Account, Alert, AlertTrigger, Screen
from app.services.screener.evaluator import run_screen
from app.services.screener.metrics import METRICS
from app.services.screener.query import (
    Operator,
    QueryTooComplexError,
    UnknownMetricError,
    parse_query,
)
from app.services.screener.technical_scanners import SCANNERS_BY_SLUG

# How far ahead a corporate-action alert may look. Bounded because an
# unbounded window would fire constantly and stop being a signal.
MAX_DAYS_BEFORE = 90
TRIGGER_HISTORY_LIMIT = 50

# A ceiling per user, not a paywall tier -- every alert is work the
# evaluation job does on every run, so an unbounded count is a way for
# one account to degrade the job for everyone.
MAX_ALERTS_PER_USER = 100  # hard ceiling for Pro; Free limit is tier-aware

# Prompt 20 -- a placeholder cap on how many fired-alert lines go into
# one digest email, same "provisional ceiling, not a paywall tier"
# spirit as MAX_ALERTS_PER_USER above, and explicitly NOT derived from
# Prompt 15d's unit economics (which doesn't exist yet -- see
# PROJECT_STATUS.md). The build plan's "hard daily per-user cap"
# language is about capping *paid*-channel (WhatsApp) volume
# specifically; with WhatsApp out of scope this pass, every channel
# here is free/unbounded-cost, so this cap exists purely to keep one
# digest email readable, not to control spend.
MAX_ALERT_LINES_PER_DIGEST = 20


class InvalidConditionError(ValueError):
    """Raised for a condition that isn't in the whitelisted shape."""


class UnknownSymbolError(ValueError):
    """Raised when an alert names a company we don't track."""


class UnknownScreenError(ValueError):
    """
    Raised when an alert names a screen that doesn't exist -- or exists
    but isn't visible to this user. Deliberately the same error for
    both: a private screen belonging to someone else must answer "not
    found" exactly like a made-up id would, or the alert's own fired
    descriptions become an oracle for a stranger's private screen (Rule
    7 -- per-user isolation enforced at the query level).
    """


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


class TechnicalSignalCondition(BaseModel):
    """A named technical scanner (golden cross, RSI oversold, ...)
    firing for one company. Wraps app.services.screener.
    technical_scanners' existing predicates rather than reimplementing
    them -- same one-whitelist-not-two discipline as MetricCondition's
    reuse of the METRICS registry."""

    type: Literal["technical_signal"] = "technical_signal"
    scanner_slug: str

    @model_validator(mode="after")
    def _validate(self) -> TechnicalSignalCondition:
        if self.scanner_slug not in SCANNERS_BY_SLUG:
            raise ValueError(f"Unknown scanner: {self.scanner_slug!r}")
        return self


class ScreenerTriggerCondition(BaseModel):
    """ "A new stock entered screen X." Unlike every other condition
    type, this isn't about one company -- Alert.symbol is None for
    these, Alert.screen_id points at the watched Screen instead. The
    match-set baseline lives on Screen (see diff_screen_matches), not
    here."""

    type: Literal["screener_trigger"] = "screener_trigger"
    screen_id: uuid_module.UUID


# The five ShareholdingPattern percentage columns -- already present on
# every snapshot row (snapshot.py Slice A), so no extra query is needed
# to evaluate this condition type.
SHAREHOLDING_FIELDS: dict[str, str] = {
    "promoter_pct": "Promoter holding",
    # promoter_pledge_pct deliberately absent -- see
    # app/services/screener/metrics.py's comment: IndianAPI has no
    # pledge field, so an alert on it could never fire.
    "fii_pct": "FII holding",
    "dii_pct": "DII holding",
    "public_pct": "Public holding",
}


class ShareholdingChangeCondition(BaseModel):
    """A ShareholdingPattern field moving by at least `threshold_pct`
    percentage points since the last time this alert fired. There's no
    natural met/not-met state the way a threshold has -- see
    evaluate_alert's shareholding branch for the ratcheted-baseline
    logic this needs instead."""

    type: Literal["shareholding_change"] = "shareholding_change"
    field: str
    threshold_pct: float

    @model_validator(mode="after")
    def _validate(self) -> ShareholdingChangeCondition:
        if self.field not in SHAREHOLDING_FIELDS:
            raise ValueError(f"Unknown shareholding field: {self.field!r}")
        if self.threshold_pct <= 0:
            raise ValueError("threshold_pct must be positive")
        return self


AlertCondition = (
    MetricCondition
    | CorporateActionCondition
    | TechnicalSignalCondition
    | ScreenerTriggerCondition
    | ShareholdingChangeCondition
)


def parse_condition(raw: dict) -> AlertCondition:
    """
    Structured parse into one of five known shapes. Anything else raises.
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
        if kind == "technical_signal":
            return TechnicalSignalCondition(**raw)
        if kind == "screener_trigger":
            return ScreenerTriggerCondition(**raw)
        if kind == "shareholding_change":
            return ShareholdingChangeCondition(**raw)
    except (ValidationError, UnknownMetricError, ValueError) as exc:
        raise InvalidConditionError(str(exc)) from exc

    raise InvalidConditionError(
        f"Unknown condition type {kind!r}; expected one of 'metric', 'corporate_action', "
        "'technical_signal', 'screener_trigger', 'shareholding_change'"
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


def evaluate_technical_signal_condition(condition: TechnicalSignalCondition, row: dict) -> bool:
    """The scanner predicates already treat missing inputs as
    "doesn't match" (never crash, never false-positive) -- see
    technical_scanners.py's own module docstring -- so unlike
    evaluate_metric_condition there's no separate None case to
    propagate here."""
    return SCANNERS_BY_SLUG[condition.scanner_slug].predicate(row)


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

    `fired_override` is None for every condition type whose fire
    decision genuinely is "did the key change" (metric,
    corporate_action, technical_signal) -- apply_evaluation falls back
    to should_fire for those. shareholding_change sets it explicitly:
    its fire decision is "did the value move past a threshold from a
    ratcheted baseline," which isn't expressible as a plain key
    transition (the key/baseline can legitimately change without firing,
    and must not fire on every microscopic drift).
    """

    key: str | None
    snapshot_value: str | None = None
    fired_override: bool | None = None


def evaluate_alert(
    db: Session,
    alert: Alert,
    condition: AlertCondition,
    snapshot_by_symbol: dict[str, dict],
    today: dt.date | None = None,
) -> Evaluation:
    """
    Evaluates every condition type except screener_trigger, which has
    no single symbol to key on and is evaluated separately -- see
    diff_screen_matches and apply_screener_trigger_evaluation.

    Takes the whole `alert` (not just its symbol) because
    shareholding_change needs `alert.last_state_key` as its ratcheted
    baseline, not just the symbol.
    """
    if isinstance(condition, MetricCondition):
        row = snapshot_by_symbol.get(alert.symbol) if alert.symbol else None
        if row is None:
            return Evaluation(key=None)
        met = evaluate_metric_condition(condition, row)
        if met is None:
            return Evaluation(key=None)
        value = row.get(METRICS[condition.metric].snapshot_field)
        return Evaluation(key=MET if met else NOT_MET, snapshot_value=str(value))

    if isinstance(condition, TechnicalSignalCondition):
        row = snapshot_by_symbol.get(alert.symbol) if alert.symbol else None
        if row is None:
            return Evaluation(key=None)
        met = evaluate_technical_signal_condition(condition, row)
        value = row.get("close")
        return Evaluation(key=MET if met else NOT_MET, snapshot_value=str(value))

    if isinstance(condition, CorporateActionCondition):
        if alert.symbol is None:
            return Evaluation(key=None)
        action_date = evaluate_corporate_action_condition(db, condition, alert.symbol, today=today)
        if action_date is None:
            return Evaluation(key=NOT_MET)
        # Keyed on the date, so consecutive actions are separate events.
        return Evaluation(
            key=f"ca:{action_date.isoformat()}", snapshot_value=action_date.isoformat()
        )

    if isinstance(condition, ShareholdingChangeCondition):
        row = snapshot_by_symbol.get(alert.symbol) if alert.symbol else None
        if row is None:
            return Evaluation(key=None)
        value = row.get(condition.field)
        if not isinstance(value, int | float):
            return Evaluation(key=None)
        current = float(value)
        baseline = alert.last_state_key
        if baseline is None:
            # First observation: nothing to compare against yet, same
            # "establish the baseline, don't report anything as new"
            # asymmetry as diff_screen_matches' first evaluation, and
            # for the same reason -- there is no "before" value.
            return Evaluation(key=str(current), snapshot_value=str(current), fired_override=False)
        delta = abs(current - float(baseline))
        fired = delta >= condition.threshold_pct
        # Ratchet the baseline forward only on a real fire -- otherwise
        # small day-to-day noise around the baseline would let it drift
        # without ever crossing threshold_pct relative to the *last
        # flagged* value.
        new_key = str(current) if fired else baseline
        return Evaluation(key=new_key, snapshot_value=str(current), fired_override=fired)

    raise InvalidConditionError(
        f"{type(condition).__name__} is not evaluable via evaluate_alert "
        "(screener_trigger uses diff_screen_matches instead)"
    )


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

    fired = (
        evaluation.fired_override
        if evaluation.fired_override is not None
        else should_fire(alert.last_state_key, evaluation)
    )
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


# --------------------------------------------------------------------------
# Anti-spam: cooldown + exponential backoff
# --------------------------------------------------------------------------
#
# Evaluation runs once daily (see worker.py::_evaluate_alerts), so a
# condition can't mechanically fire more than once per day per alert --
# same-day flooding isn't a real risk here. The real noise is a
# condition re-crossing "met" every few days near a threshold (met ->
# not-met -> met -> ...), which plain edge-triggering re-notifies every
# single time, since re-entering "met" always looks like a fresh
# transition. should_notify is the second, separate decision (on top of
# apply_evaluation's "did this genuinely fire") that suppresses that.
#
# BASE_COOLDOWN_HOURS must be set above the minimum realistic flap
# period. Under once-daily evaluation, the fastest possible flap is
# met (day 1) -> not-met (day 2, no fire) -> met (day 3) -- 48 hours
# apart. A 24h base would do nothing against exactly this pattern.

BASE_COOLDOWN_HOURS = 72
MAX_BACKOFF_LEVEL = 5
MAX_COOLDOWN_HOURS = 30 * 24


def should_notify(
    previous_triggered_at: dt.datetime | None, backoff_level: int, now: dt.datetime
) -> bool:
    """
    Pure function, no DB -- directly unit-testable against a simulated
    multi-day flap, not just asserted against a loose upper bound.

    `previous_triggered_at` must be the alert's last_triggered_at from
    *before* apply_evaluation ran (it overwrites that column on a fresh
    fire), otherwise every fire would compare against itself and always
    pass. True (never suppressed) when the alert has never fired before
    -- there's nothing to cool down from.
    """
    if previous_triggered_at is None:
        return True
    cooldown_hours = min(BASE_COOLDOWN_HOURS * (2**backoff_level), MAX_COOLDOWN_HOURS)
    return now - previous_triggered_at >= dt.timedelta(hours=cooldown_hours)


def apply_notify_decision(
    alert: Alert, previous_triggered_at: dt.datetime | None, now: dt.datetime
) -> bool:
    """
    Call once apply_evaluation (or apply_screener_trigger_evaluation)
    confirms a real fire. Decides whether this fire is *also* eligible
    for notification on any channel, and updates
    alert.notify_backoff_level in place (does not commit -- caller
    batches the whole run). One decision governs every channel
    uniformly: a cooldown-suppressed fire produces nothing on email,
    push, *or* the in-app bell, even though it's still fully recorded
    as an AlertTrigger -- that asymmetry (visible on the alert's own
    trigger-history page, absent from the bell) is deliberate, not a
    bug, so a future reader doesn't "fix" the bell to show it anyway.
    """
    notify = should_notify(previous_triggered_at, alert.notify_backoff_level, now)
    alert.notify_backoff_level = (
        0 if notify else min(alert.notify_backoff_level + 1, MAX_BACKOFF_LEVEL)
    )
    return notify


# --------------------------------------------------------------------------
# screener_trigger: screen-level match-set diffing
# --------------------------------------------------------------------------


def _current_screen_matches(screen: Screen, rows: list[dict]) -> list[str] | None:
    """Sorted symbols the screen's own query currently matches, or None
    if it can't be evaluated at all. Stored queries are validated on
    the way in (create_alert / screener share), so this shouldn't
    happen -- but a metric retired from the registry after the fact is
    a real possible cause, and a screen that can't be evaluated should
    be skipped quietly rather than crash the whole run."""
    try:
        query = parse_query(screen.query_json)
    except (QueryTooComplexError, UnknownMetricError, ValueError):
        return None
    return sorted(row["symbol"] for row in run_screen(query, rows))


def diff_screen_matches(screen: Screen, rows: list[dict], now: dt.datetime) -> list[str] | None:
    """
    Runs the screen's own query against the current snapshot, diffs the
    match set against Screen.last_match_symbols, and updates the
    screen's baseline in place (caller commits) -- the *consuming*,
    state-advancing read. Used by screener_trigger alert evaluation
    only; see preview_screen_diff for the daily digest's non-mutating
    equivalent, and why the two must not be the same call.

    Returns the sorted list of newly-matching symbols (empty if nothing
    changed), or None on the screen's first-ever evaluation --
    deliberately distinct from an empty list, since "nothing new" and
    "no baseline to compare against yet" are different facts. Both mean
    "don't report anything," but only the None case should be treated
    as establishing a baseline rather than a real (empty) diff. Also
    None (and no mutation at all) when the screen's query can't be
    evaluated -- same "unevaluable never touches stored state"
    discipline as the rest of this module.
    """
    current_symbols = _current_screen_matches(screen, rows)
    if current_symbols is None:
        return None

    previous = screen.last_match_symbols
    screen.last_evaluated_at = now
    screen.last_match_symbols = current_symbols

    if previous is None:
        return None
    return sorted(set(current_symbols) - set(previous))


def preview_screen_diff(screen: Screen, rows: list[dict], now: dt.datetime) -> list[str] | None:
    """
    Same diff as diff_screen_matches, except it never *advances* an
    already-established baseline. For the daily digest job only.

    Why a separate function, not just "call diff_screen_matches and
    ignore the mutation": the digest runs at 08:30 IST, *before* the
    alert-evaluation job (~20:00 IST) each day. If the digest also
    advanced an existing baseline, the later alert run would compare
    "today vs today" against a snapshot that hasn't changed since the
    digest ran (both read the same once-daily-refreshed snapshot), see
    an empty diff every time, and screener_trigger alerts would never
    fire. Reading the still-previous baseline here is also the
    *correct* answer for the digest's own purpose -- it wants "what
    changed recently," not "what changed since this exact moment" -- so
    this isn't a workaround, it's the right read for what the digest is
    for.

    It DOES still establish the baseline on a screen's first-ever
    evaluation (previous is None): that's not "consuming" a diff, since
    there's nothing to report either way on a first look (same as
    diff_screen_matches), and without this, a screen watched only by
    the digest -- no screener_trigger alert ever created on it -- would
    never get a baseline established at all, and so would never report
    anything, forever.
    """
    current_symbols = _current_screen_matches(screen, rows)
    if current_symbols is None:
        return None
    previous = screen.last_match_symbols
    if previous is None:
        screen.last_evaluated_at = now
        screen.last_match_symbols = current_symbols
        return None
    return sorted(set(current_symbols) - set(previous))


def apply_screener_trigger_evaluation(
    db: Session, alert: Alert, new_symbols: list[str] | None, now: dt.datetime
) -> bool:
    """
    Records a screener_trigger firing from an already-computed
    diff_screen_matches result. Unlike apply_evaluation, there's no
    last_state_key to update here -- the baseline lives on Screen, not
    Alert (see diff_screen_matches). Does not commit.
    """
    if not new_symbols:
        return False
    alert.last_triggered_at = now
    db.add(
        AlertTrigger(
            alert_id=alert.id,
            triggered_at=now,
            snapshot_value=", ".join(new_symbols)[:255],
        )
    )
    return True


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


def screens_for_digest(db: Session, user_id: uuid_module.UUID) -> list[Screen]:
    """
    Screens the daily digest's "screens changed" section should check
    for this user: every screen they own (excluding presets, which
    aren't personal), plus every screen they have a screener_trigger
    alert on -- which may belong to someone else, if it's public.
    Deduplicated.
    """
    owned = db.query(Screen).filter(Screen.user_id == user_id, Screen.is_preset.is_(False)).all()
    alerted_ids = {
        row[0]
        for row in db.query(Alert.screen_id).filter(
            Alert.user_id == user_id, Alert.screen_id.is_not(None)
        )
    }
    owned_ids = {s.id for s in owned}
    missing_ids = alerted_ids - owned_ids
    extra = db.query(Screen).filter(Screen.id.in_(missing_ids)).all() if missing_ids else []
    return owned + extra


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


def describe_condition(
    condition: AlertCondition,
    symbol: str | None = None,
    screen_name: str | None = None,
    new_symbols: list[str] | None = None,
) -> str:
    """
    A plain-language restatement of what the user asked to be told.

    Deliberately descriptive, never directive: "TCS: Price below ₹1,000",
    never "TCS is a buy". An alert notification is the surface where
    advice-shaped language would be easiest to slip into and hardest to
    notice, so the wording is generated from the condition rather than
    written per-alert.

    `symbol` is required for every condition type except
    screener_trigger, which instead takes `screen_name`/`new_symbols` --
    it has no single company to name (the fact is "N new stocks entered
    screen X," plural).
    """
    if isinstance(condition, MetricCondition):
        assert symbol is not None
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

    if isinstance(condition, TechnicalSignalCondition):
        assert symbol is not None
        scanner = SCANNERS_BY_SLUG[condition.scanner_slug]
        return f"{symbol}: {scanner.name} -- {scanner.description}"

    if isinstance(condition, CorporateActionCondition):
        assert symbol is not None
        if condition.days_before == 0:
            return f"{symbol}: {condition.action_type} today"
        return f"{symbol}: {condition.action_type} within {condition.days_before} days"

    if isinstance(condition, ShareholdingChangeCondition):
        assert symbol is not None
        field_label = SHAREHOLDING_FIELDS[condition.field]
        return f"{symbol}: {field_label} moved by at least {condition.threshold_pct:g}pp"

    # ScreenerTriggerCondition
    names = ", ".join(new_symbols or [])
    count = len(new_symbols or [])
    plural = "match" if count == 1 else "matches"
    return f'"{screen_name}": {count} new {plural} -- {names}'


def list_alerts(db: Session, user_id: uuid_module.UUID) -> list[dict]:
    """Every alert for one user. Filtered by user_id in the query.
    outerjoin'd against Screen for screener_trigger alerts' display
    name -- symbol-based alerts get a NULL screen_name and vice versa."""
    rows = (
        db.query(Alert, Screen.name)
        .outerjoin(Screen, Screen.id == Alert.screen_id)
        .filter(Alert.user_id == user_id)
        .order_by(Alert.symbol.asc().nulls_last())
        .all()
    )
    return [
        {
            "id": str(alert.id),
            "symbol": alert.symbol,
            "screen_id": str(alert.screen_id) if alert.screen_id else None,
            "screen_name": screen_name,
            "condition": alert.condition_json,
            "notify_email": alert.notify_email,
            "notify_push": alert.notify_push,
            "notify_telegram": alert.notify_telegram,
            "notify_whatsapp": alert.notify_whatsapp,
            "last_triggered_at": (
                alert.last_triggered_at.isoformat() if alert.last_triggered_at else None
            ),
        }
        for alert, screen_name in rows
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
    raw_condition: dict,
    symbol: str | None = None,
    notify_email: bool = False,
    notify_push: bool = False,
    notify_telegram: bool = False,
    notify_whatsapp: bool = False,
    account: Account | None = None,
) -> dict:
    """
    Validates everything before storing. Nothing invalid reaches the DB.

    `symbol` is required for every condition type except
    screener_trigger, which supplies its own screen_id inside the
    condition and must not also be given a symbol (the Alert row's own
    CHECK constraint would reject that combination anyway, but this
    raises a clean InvalidConditionError instead of an IntegrityError).

    The symbol/screen existence checks are not decoration: both are
    foreign keys, so an unknown one would otherwise surface as an
    IntegrityError at commit -- a 500, and a session left needing a
    rollback -- instead of a 404 the caller can act on. The screen
    check additionally enforces visibility (Rule 7): a screen_id must
    belong to this user, or be public/preset, or it's treated exactly
    like a screen_id that doesn't exist at all.
    """
    condition = parse_condition(raw_condition)  # raises InvalidConditionError

    normalised_symbol: str | None = None
    screen_id: uuid_module.UUID | None = None

    if isinstance(condition, ScreenerTriggerCondition):
        if symbol is not None:
            raise InvalidConditionError("screener_trigger alerts must not also specify a symbol")
        screen = db.query(Screen).filter(Screen.id == condition.screen_id).first()
        if screen is None or not (
            screen.user_id == user_id or screen.is_public or screen.is_preset
        ):
            raise UnknownScreenError(f"Unknown screen: {condition.screen_id}")
        screen_id = screen.id
    else:
        if symbol is None:
            raise InvalidConditionError("symbol is required for this condition type")
        normalised_symbol = symbol.upper()
        if db.query(Company.symbol).filter(Company.symbol == normalised_symbol).first() is None:
            raise UnknownSymbolError(f"Unknown symbol: {normalised_symbol!r}")

    from app.services.subscription import effective_tier, get_limits

    max_alerts = MAX_ALERTS_PER_USER
    if account is not None:
        tier = effective_tier(account)
        max_alerts = get_limits(tier)["max_alerts"]
    existing = db.query(Alert.id).filter(Alert.user_id == user_id).count()
    if existing >= max_alerts:
        raise AlertLimitError(f"At the limit of {max_alerts} alerts")

    alert = Alert(
        user_id=user_id,
        symbol=normalised_symbol,
        screen_id=screen_id,
        condition_json=raw_condition,
        notify_email=notify_email,
        notify_push=notify_push,
        notify_telegram=notify_telegram,
        notify_whatsapp=notify_whatsapp,
    )
    db.add(alert)
    db.commit()
    return {
        "id": str(alert.id),
        "symbol": alert.symbol,
        "screen_id": str(alert.screen_id) if alert.screen_id else None,
        "condition": alert.condition_json,
        "notify_email": alert.notify_email,
        "notify_push": alert.notify_push,
        "notify_telegram": alert.notify_telegram,
        "notify_whatsapp": alert.notify_whatsapp,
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
