"""
Alerts -- BUILD_PLAN.md Prompt 7, extended by BUILD_PLAN_V2 Prompt 20
(free channels only -- see PROJECT_STATUS.md for why WhatsApp/Telegram
and multi-watchlist are out of scope).

Weighted deliberately toward the rules this feature can violate:

- **Rule 3** (no eval/exec): conditions are user-authored JSON, so the
  parser is an attack surface. Tests assert unknown metrics, unknown
  condition types and malformed shapes are all *rejected*, never
  interpreted.
- **Rule 7** (per-user isolation at the query level): `AlertTrigger` has
  no `user_id`, so trigger history is only safe because it joins through
  `Alert`. There are explicit cross-user tests for read and delete, plus
  (Prompt 20) a cross-user test for the new screen_id path -- a
  screener_trigger alert must not be attachable to a stranger's private
  screen.
- **Anti-spam mechanism, not a loose bound**: the cooldown/backoff tests
  assert the exact multi-day flap pattern collapses to one notification,
  using the real BASE_COOLDOWN_HOURS -- not just "fewer than N", which
  would pass trivially under once-daily evaluation regardless of whether
  the cooldown code does anything at all.
"""

from __future__ import annotations

import datetime as dt
import secrets
import uuid as uuid_module

from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.core.cookies import CSRF_COOKIE, CSRF_HEADER
from app.main import app
from app.models.core import Company
from app.models.market_data import CorporateAction
from app.models.users import Account, Alert, AlertTrigger, Screen
from app.services import alerts as alerts_service
from app.services import notifications as notifications_service
from app.services.alerts import (
    CorporateActionCondition,
    InvalidConditionError,
    MetricCondition,
    ScreenerTriggerCondition,
    ShareholdingChangeCondition,
    TechnicalSignalCondition,
)
from app.services.screener.query import Operator

SYM = "ZQALERT"

# A query matching any company with a positive close price -- broad and
# controllable via each test's own fabricated snapshot rows.
_ANY_POSITIVE_CLOSE_QUERY = {
    "type": "group",
    "logic": "AND",
    "conditions": [{"type": "condition", "metric": "close", "operator": "gt", "value": 0}],
}


def _account(db: Session, email: str) -> Account:
    """
    Built directly rather than through /auth/signup: these are
    service-level tests of the isolation *mechanism*, and the HTTP path
    is already covered end-to-end by test_isolation.py. `created_at` is
    non-nullable with no server default, so it's set explicitly.
    """
    account = Account(
        email=email,
        password_hash="x",
        email_verified=True,
        created_at=dt.datetime.now(dt.UTC),
    )
    db.add(account)
    db.commit()
    return account


def _company(db: Session, symbol: str = SYM) -> None:
    if db.query(Company).filter(Company.symbol == symbol).first() is None:
        db.add(Company(symbol=symbol, name=f"ZQ Alert Test Co {symbol}", sector="IT"))
        db.commit()


def _screen(
    db: Session,
    user_id: uuid_module.UUID | None,
    *,
    is_public: bool = False,
    is_preset: bool = False,
) -> Screen:
    now = dt.datetime.now(dt.UTC)
    screen = Screen(
        user_id=user_id,
        name="ZQ Test Screen",
        type="fundamental",
        query_json=_ANY_POSITIVE_CLOSE_QUERY,
        is_preset=is_preset,
        is_public=is_public,
        # A real public screen always has a share_slug (the only way to
        # reach it) -- matching that invariant here, rather than only in
        # app code, so a test fixture can never construct the same
        # public-but-unreachable shape that once broke discover_feed.
        share_slug=secrets.token_urlsafe(6)[:8] if is_public else None,
        created_at=now,
        updated_at=now,
    )
    db.add(screen)
    db.commit()
    return screen


# --------------------------------------------------------------------------
# Rule 3 -- the condition parser is a whitelist, not an interpreter
# --------------------------------------------------------------------------


def test_valid_metric_condition_parses() -> None:
    condition = alerts_service.parse_condition(
        {"type": "metric", "metric": "close", "operator": "lt", "value": 1000}
    )
    assert isinstance(condition, MetricCondition)
    assert condition.metric == "close"


def test_unknown_metric_is_rejected_not_ignored() -> None:
    # A metric outside the screener's registry must raise, never fall
    # through to a None comparison that quietly never fires.
    try:
        alerts_service.parse_condition(
            {"type": "metric", "metric": "__import__", "operator": "lt", "value": 1}
        )
    except InvalidConditionError as exc:
        assert "__import__" in str(exc)
    else:  # pragma: no cover
        raise AssertionError("expected InvalidConditionError")


def test_unknown_condition_type_is_rejected() -> None:
    for raw in (
        {"type": "eval", "expr": "1+1"},
        {"type": None},
        {},
    ):
        try:
            alerts_service.parse_condition(raw)
        except InvalidConditionError:
            pass
        else:  # pragma: no cover
            raise AssertionError(f"expected rejection for {raw!r}")


def test_between_requires_two_ordered_values() -> None:
    for value in ([100], [200, 100], 100):
        try:
            alerts_service.parse_condition(
                {"type": "metric", "metric": "pe", "operator": "between", "value": value}
            )
        except InvalidConditionError:
            pass
        else:  # pragma: no cover
            raise AssertionError(f"expected rejection for between value {value!r}")


def test_corporate_action_window_is_bounded() -> None:
    # An unbounded look-ahead would fire constantly and stop being useful.
    try:
        alerts_service.parse_condition(
            {"type": "corporate_action", "action_type": "Dividend", "days_before": 5000}
        )
    except InvalidConditionError:
        pass
    else:  # pragma: no cover
        raise AssertionError("expected rejection for an out-of-range window")


def test_technical_signal_condition_validates_scanner_slug() -> None:
    condition = alerts_service.parse_condition(
        {"type": "technical_signal", "scanner_slug": "golden-cross"}
    )
    assert isinstance(condition, TechnicalSignalCondition)

    try:
        alerts_service.parse_condition({"type": "technical_signal", "scanner_slug": "nope"})
    except InvalidConditionError:
        pass
    else:  # pragma: no cover
        raise AssertionError("expected rejection for an unknown scanner slug")


def test_shareholding_change_condition_validates_field_and_threshold() -> None:
    condition = alerts_service.parse_condition(
        {"type": "shareholding_change", "field": "fii_pct", "threshold_pct": 2.0}
    )
    assert isinstance(condition, ShareholdingChangeCondition)

    for raw in (
        {"type": "shareholding_change", "field": "nope", "threshold_pct": 1},
        {"type": "shareholding_change", "field": "fii_pct", "threshold_pct": 0},
        {"type": "shareholding_change", "field": "fii_pct", "threshold_pct": -1},
    ):
        try:
            alerts_service.parse_condition(raw)
        except InvalidConditionError:
            pass
        else:  # pragma: no cover
            raise AssertionError(f"expected rejection for {raw!r}")


def test_screener_trigger_condition_parses_a_screen_id() -> None:
    screen_id = uuid_module.uuid4()
    condition = alerts_service.parse_condition(
        {"type": "screener_trigger", "screen_id": str(screen_id)}
    )
    assert isinstance(condition, ScreenerTriggerCondition)
    assert condition.screen_id == screen_id


# --------------------------------------------------------------------------
# Evaluation -- pure predicate functions
# --------------------------------------------------------------------------


def test_metric_condition_evaluates_against_a_snapshot_row() -> None:
    condition = MetricCondition(metric="close", operator=Operator.LT, value=1000)
    assert alerts_service.evaluate_metric_condition(condition, {"close": 900}) is True
    assert alerts_service.evaluate_metric_condition(condition, {"close": 1100}) is False


def test_missing_metric_evaluates_to_none_not_false() -> None:
    # None and False are different: False means "checked, not met",
    # None means "couldn't check". An alert must never fire on absence,
    # and must not be recorded as evaluated either.
    condition = MetricCondition(metric="close", operator=Operator.LT, value=1000)
    assert alerts_service.evaluate_metric_condition(condition, {"close": None}) is None
    assert alerts_service.evaluate_metric_condition(condition, {}) is None


def test_technical_signal_condition_wraps_the_scanner_predicate() -> None:
    condition = TechnicalSignalCondition(scanner_slug="rsi-oversold")
    assert alerts_service.evaluate_technical_signal_condition(condition, {"rsi_14": 20}) is True
    assert alerts_service.evaluate_technical_signal_condition(condition, {"rsi_14": 50}) is False
    # Scanner predicates already treat missing inputs as "doesn't match".
    assert alerts_service.evaluate_technical_signal_condition(condition, {}) is False


def test_corporate_action_condition_looks_forward_only(db: Session) -> None:
    _company(db)
    today = dt.date(2026, 8, 4)
    db.add_all(
        [
            # Yesterday -- already happened, not "approaching".
            CorporateAction(symbol=SYM, action_date=dt.date(2026, 8, 3), type="Dividend"),
            # Inside the window.
            CorporateAction(symbol=SYM, action_date=dt.date(2026, 8, 6), type="Dividend"),
        ]
    )
    db.commit()

    condition = CorporateActionCondition(action_type="dividend", days_before=5)
    hit = alerts_service.evaluate_corporate_action_condition(db, condition, SYM, today=today)
    assert hit == dt.date(2026, 8, 6)


def test_corporate_action_outside_window_does_not_match(db: Session) -> None:
    _company(db)
    db.add(CorporateAction(symbol=SYM, action_date=dt.date(2026, 12, 1), type="Dividend"))
    db.commit()

    condition = CorporateActionCondition(action_type="Dividend", days_before=5)
    assert (
        alerts_service.evaluate_corporate_action_condition(
            db, condition, SYM, today=dt.date(2026, 8, 4)
        )
        is None
    )


# --------------------------------------------------------------------------
# Rule 7 -- isolation is enforced in the query
# --------------------------------------------------------------------------


def test_alerts_are_listed_only_for_their_owner(db: Session) -> None:
    _company(db)
    alice = _account(db, "zq-alice-alerts@example.com")
    bob = _account(db, "zq-bob-alerts@example.com")

    alerts_service.create_alert(
        db,
        alice.id,
        {"type": "metric", "metric": "close", "operator": "lt", "value": 100},
        symbol=SYM,
    )

    assert len(alerts_service.list_alerts(db, alice.id)) == 1
    assert alerts_service.list_alerts(db, bob.id) == []


def test_trigger_history_is_not_readable_across_users(db: Session) -> None:
    """
    The core isolation test. AlertTrigger has no user_id, so this is only
    safe because the query joins through Alert.user_id. Holding a valid
    alert id must not be enough.
    """
    _company(db)
    alice = _account(db, "zq-alice-triggers@example.com")
    bob = _account(db, "zq-bob-triggers@example.com")

    created = alerts_service.create_alert(
        db,
        alice.id,
        {"type": "metric", "metric": "close", "operator": "lt", "value": 100},
        symbol=SYM,
    )
    alert_id = uuid_module.UUID(created["id"])
    db.add(
        AlertTrigger(
            alert_id=alert_id,
            triggered_at=dt.datetime.now(dt.UTC),
            snapshot_value="99.50",
        )
    )
    db.commit()

    # Owner sees it.
    owner_view = alerts_service.list_trigger_history(db, alice.id, alert_id)
    assert owner_view is not None
    assert owner_view[0]["snapshot_value"] == "99.50"

    # Bob holds a genuine alert id and still gets nothing -- and the same
    # answer as for a nonexistent id, so this can't probe what exists.
    assert alerts_service.list_trigger_history(db, bob.id, alert_id) is None
    assert alerts_service.list_trigger_history(db, bob.id, uuid_module.uuid4()) is None


def test_trigger_history_is_newest_first(db: Session) -> None:
    _company(db)
    alice = _account(db, "zq-alice-order@example.com")
    created = alerts_service.create_alert(
        db,
        alice.id,
        {"type": "metric", "metric": "close", "operator": "lt", "value": 100},
        symbol=SYM,
    )
    alert_id = uuid_module.UUID(created["id"])
    db.add_all(
        [
            AlertTrigger(
                alert_id=alert_id,
                triggered_at=dt.datetime(2026, 8, 1, tzinfo=dt.UTC),
                snapshot_value="older",
            ),
            AlertTrigger(
                alert_id=alert_id,
                triggered_at=dt.datetime(2026, 8, 4, tzinfo=dt.UTC),
                snapshot_value="newer",
            ),
        ]
    )
    db.commit()

    history = alerts_service.list_trigger_history(db, alice.id, alert_id)
    assert history is not None
    assert [h["snapshot_value"] for h in history] == ["newer", "older"]


def test_delete_is_scoped_to_the_owner(db: Session) -> None:
    _company(db)
    alice = _account(db, "zq-alice-delete@example.com")
    bob = _account(db, "zq-bob-delete@example.com")

    created = alerts_service.create_alert(
        db,
        alice.id,
        {"type": "metric", "metric": "close", "operator": "lt", "value": 100},
        symbol=SYM,
    )
    alert_id = uuid_module.UUID(created["id"])

    # Bob cannot delete Alice's alert, and it survives.
    assert alerts_service.delete_alert(db, bob.id, alert_id) is False
    assert db.query(Alert).filter(Alert.id == alert_id).first() is not None

    assert alerts_service.delete_alert(db, alice.id, alert_id) is True
    assert db.query(Alert).filter(Alert.id == alert_id).first() is None


def test_invalid_condition_never_reaches_the_database(db: Session) -> None:
    _company(db)
    alice = _account(db, "zq-alice-invalid@example.com")
    before = db.query(Alert).filter(Alert.user_id == alice.id).count()

    try:
        alerts_service.create_alert(db, alice.id, {"type": "metric", "metric": "nope"}, symbol=SYM)
    except InvalidConditionError:
        pass
    else:  # pragma: no cover
        raise AssertionError("expected InvalidConditionError")

    assert db.query(Alert).filter(Alert.user_id == alice.id).count() == before


def test_unknown_symbol_is_rejected_before_the_foreign_key_fires(db: Session) -> None:
    # alerts.symbol is an FK to core.companies.symbol. Without an explicit
    # check this surfaces as an IntegrityError at commit -- a 500, and a
    # session left needing a rollback -- rather than a 404.
    alice = _account(db, "zq-alice-badsymbol@example.com")
    try:
        alerts_service.create_alert(
            db,
            alice.id,
            {"type": "metric", "metric": "close", "operator": "lt", "value": 100},
            symbol="ZQNOSUCHCO",
        )
    except alerts_service.UnknownSymbolError:
        pass
    else:  # pragma: no cover
        raise AssertionError("expected UnknownSymbolError")


def test_screener_trigger_requires_no_symbol(db: Session) -> None:
    alice = _account(db, "zq-alice-screentrigger-symbol@example.com")
    screen = _screen(db, alice.id)
    try:
        alerts_service.create_alert(
            db,
            alice.id,
            {"type": "screener_trigger", "screen_id": str(screen.id)},
            symbol=SYM,
        )
    except InvalidConditionError:
        pass
    else:  # pragma: no cover
        raise AssertionError("expected rejection for a screener_trigger alert with a symbol")


def test_screener_trigger_rejects_a_private_screen_owned_by_someone_else(db: Session) -> None:
    """
    Rule 7. A stranger's private, unpublished screen must be
    unreachable via a guessed/enumerated screen_id -- an accepted alert
    on it would turn its fired descriptions into an oracle for its
    contents.
    """
    alice = _account(db, "zq-alice-privatescreen@example.com")
    bob = _account(db, "zq-bob-privatescreen@example.com")
    private_screen = _screen(db, alice.id, is_public=False)

    try:
        alerts_service.create_alert(
            db, bob.id, {"type": "screener_trigger", "screen_id": str(private_screen.id)}
        )
    except alerts_service.UnknownScreenError:
        pass
    else:  # pragma: no cover
        raise AssertionError("expected UnknownScreenError for a stranger's private screen")

    # Same answer for a screen id that doesn't exist at all -- can't be
    # used to distinguish "private" from "nonexistent".
    try:
        alerts_service.create_alert(
            db, bob.id, {"type": "screener_trigger", "screen_id": str(uuid_module.uuid4())}
        )
    except alerts_service.UnknownScreenError:
        pass
    else:  # pragma: no cover
        raise AssertionError("expected UnknownScreenError for a nonexistent screen")


def test_screener_trigger_accepts_a_public_screen_owned_by_someone_else(db: Session) -> None:
    alice = _account(db, "zq-alice-publicscreen@example.com")
    bob = _account(db, "zq-bob-publicscreen@example.com")
    public_screen = _screen(db, alice.id, is_public=True)

    created = alerts_service.create_alert(
        db, bob.id, {"type": "screener_trigger", "screen_id": str(public_screen.id)}
    )
    assert created["screen_id"] == str(public_screen.id)
    assert created["symbol"] is None


def test_create_alert_persists_messaging_channel_toggles(db: Session) -> None:
    _company(db)
    user = _account(db, "zq-messaging-toggles@example.com")

    created = alerts_service.create_alert(
        db,
        user.id,
        {"type": "metric", "metric": "close", "operator": "lt", "value": 100},
        symbol=SYM,
        notify_telegram=True,
        notify_whatsapp=True,
    )

    assert created["notify_telegram"] is True
    assert created["notify_whatsapp"] is True
    # And they round-trip through list_alerts.
    listed = alerts_service.list_alerts(db, user.id)
    assert listed[0]["notify_telegram"] is True
    assert listed[0]["notify_whatsapp"] is True

    # Default off when not requested.
    other = alerts_service.create_alert(
        db,
        user.id,
        {"type": "metric", "metric": "close", "operator": "gt", "value": 5},
        symbol=SYM,
    )
    assert other["notify_telegram"] is False
    assert other["notify_whatsapp"] is False


# --------------------------------------------------------------------------
# Edge triggering -- the difference between an alert and daily spam
# --------------------------------------------------------------------------


def _alert(db: Session, user_id: uuid_module.UUID, condition: dict | None = None) -> Alert:
    created = alerts_service.create_alert(
        db,
        user_id,
        condition or {"type": "metric", "metric": "close", "operator": "lt", "value": 1000},
        symbol=SYM,
    )
    return db.query(Alert).filter(Alert.id == uuid_module.UUID(created["id"])).one()


def _triggers(db: Session, alert: Alert) -> int:
    return db.query(AlertTrigger).filter(AlertTrigger.alert_id == alert.id).count()


def test_a_condition_that_stays_true_fires_only_once(db: Session) -> None:
    # The whole point of storing state. "close < 1000" is true every day
    # until the price recovers; notifying daily would be spam.
    _company(db)
    alert = _alert(db, _account(db, "zq-edge-once@example.com").id)
    condition = alerts_service.parse_condition(alert.condition_json)

    met = alerts_service.evaluate_alert(db, alert, condition, {SYM: {"close": 900}})
    assert alerts_service.apply_evaluation(db, alert, met) is True
    assert alerts_service.apply_evaluation(db, alert, met) is False
    assert alerts_service.apply_evaluation(db, alert, met) is False
    db.commit()

    assert _triggers(db, alert) == 1


def test_it_fires_again_after_the_condition_goes_false(db: Session) -> None:
    _company(db)
    alert = _alert(db, _account(db, "zq-edge-refire@example.com").id)
    condition = alerts_service.parse_condition(alert.condition_json)

    met = alerts_service.evaluate_alert(db, alert, condition, {SYM: {"close": 900}})
    not_met = alerts_service.evaluate_alert(db, alert, condition, {SYM: {"close": 1100}})

    assert alerts_service.apply_evaluation(db, alert, met) is True
    assert alerts_service.apply_evaluation(db, alert, not_met) is False
    assert alerts_service.apply_evaluation(db, alert, met) is True
    db.commit()

    assert _triggers(db, alert) == 2


def test_unevaluable_leaves_the_stored_state_alone(db: Session) -> None:
    """
    A missing price must not reset the alert to "unknown". If it did, the
    next successful evaluation would look like a transition and send a
    duplicate notification for something that never changed.
    """
    _company(db)
    alert = _alert(db, _account(db, "zq-edge-unknown@example.com").id)
    condition = alerts_service.parse_condition(alert.condition_json)

    met = alerts_service.evaluate_alert(db, alert, condition, {SYM: {"close": 900}})
    assert alerts_service.apply_evaluation(db, alert, met) is True
    assert alert.last_state_key == alerts_service.MET

    # No snapshot row for this company at all.
    blank = alerts_service.evaluate_alert(db, alert, condition, {})
    assert blank.key is None
    assert alerts_service.apply_evaluation(db, alert, blank) is False
    assert alert.last_state_key == alerts_service.MET  # untouched

    # And the recovery is not treated as new.
    assert alerts_service.apply_evaluation(db, alert, met) is False
    db.commit()
    assert _triggers(db, alert) == 1


def test_consecutive_corporate_actions_are_separate_events(db: Session) -> None:
    """
    Why the state key is text rather than a boolean. Two dividends whose
    windows overlap would leave a boolean permanently true, so the second
    would never be announced.
    """
    _company(db)
    alert = _alert(
        db,
        _account(db, "zq-edge-ca@example.com").id,
        {"type": "corporate_action", "action_type": "Dividend", "days_before": 60},
    )
    condition = alerts_service.parse_condition(alert.condition_json)
    db.add_all(
        [
            CorporateAction(symbol=SYM, action_date=dt.date(2026, 8, 20), type="Dividend"),
            CorporateAction(symbol=SYM, action_date=dt.date(2026, 9, 25), type="Dividend"),
        ]
    )
    db.commit()

    first = alerts_service.evaluate_alert(db, alert, condition, {}, today=dt.date(2026, 8, 4))
    assert alerts_service.apply_evaluation(db, alert, first) is True
    # Still inside the first window the next day -- same event, silent.
    assert alerts_service.apply_evaluation(db, alert, first) is False

    # Once the first date has passed, the second is the nearest ahead.
    second = alerts_service.evaluate_alert(db, alert, condition, {}, today=dt.date(2026, 8, 25))
    assert second.key != first.key
    assert alerts_service.apply_evaluation(db, alert, second) is True
    db.commit()

    assert _triggers(db, alert) == 2


def test_a_missed_metric_never_fires(db: Session) -> None:
    _company(db)
    alert = _alert(db, _account(db, "zq-edge-nometric@example.com").id)
    condition = alerts_service.parse_condition(alert.condition_json)

    blank = alerts_service.evaluate_alert(db, alert, condition, {SYM: {"close": None}})
    assert blank.key is None
    assert alerts_service.apply_evaluation(db, alert, blank) is False
    db.commit()
    assert _triggers(db, alert) == 0
    assert alert.last_triggered_at is None


def test_condition_description_states_rather_than_advises() -> None:
    condition = alerts_service.parse_condition(
        {"type": "metric", "metric": "close", "operator": "lt", "value": 1000}
    )
    described = alerts_service.describe_condition(condition, "TCS")
    assert described == "TCS: Price below ₹1,000"
    # Nothing directive may appear in a notification body.
    lowered = described.lower()
    for word in ("buy", "sell", "should", "recommend", "opportunity", "act now"):
        assert word not in lowered


# --------------------------------------------------------------------------
# Prompt 20 -- shareholding_change: ratcheted baseline, not met/not-met
# --------------------------------------------------------------------------


def test_shareholding_change_establishes_a_baseline_without_firing(db: Session) -> None:
    """First observation: nothing to compare against yet -- same
    asymmetry as a screen's first evaluation, and for the same reason."""
    _company(db)
    alert = _alert(
        db,
        _account(db, "zq-sh-baseline@example.com").id,
        {"type": "shareholding_change", "field": "fii_pct", "threshold_pct": 2.0},
    )
    condition = alerts_service.parse_condition(alert.condition_json)

    first = alerts_service.evaluate_alert(db, alert, condition, {SYM: {"fii_pct": 10.0}})
    assert alerts_service.apply_evaluation(db, alert, first) is False
    assert alert.last_state_key == "10.0"


def test_shareholding_change_fires_past_threshold_and_ratchets(db: Session) -> None:
    _company(db)
    alert = _alert(
        db,
        _account(db, "zq-sh-fire@example.com").id,
        {"type": "shareholding_change", "field": "fii_pct", "threshold_pct": 2.0},
    )
    condition = alerts_service.parse_condition(alert.condition_json)

    baseline = alerts_service.evaluate_alert(db, alert, condition, {SYM: {"fii_pct": 10.0}})
    alerts_service.apply_evaluation(db, alert, baseline)

    # A move below threshold does not fire, and does not ratchet.
    small_move = alerts_service.evaluate_alert(db, alert, condition, {SYM: {"fii_pct": 11.0}})
    assert alerts_service.apply_evaluation(db, alert, small_move) is False
    assert alert.last_state_key == "10.0"  # unchanged

    # A move past threshold fires, and ratchets the baseline forward.
    big_move = alerts_service.evaluate_alert(db, alert, condition, {SYM: {"fii_pct": 13.0}})
    assert alerts_service.apply_evaluation(db, alert, big_move) is True
    assert alert.last_state_key == "13.0"

    # The next comparison is against the new baseline (13.0), not the
    # original (10.0) -- a further move to 14.5 is only +1.5pp from the
    # ratcheted baseline, under threshold, so it must not fire even
    # though it's +4.5pp from the very first value.
    small_move_again = alerts_service.evaluate_alert(db, alert, condition, {SYM: {"fii_pct": 14.5}})
    assert alerts_service.apply_evaluation(db, alert, small_move_again) is False


# --------------------------------------------------------------------------
# Prompt 20 -- screener_trigger: screen-level match-set diffing
# --------------------------------------------------------------------------


def test_diff_screen_matches_establishes_baseline_on_first_run_without_reporting_new(
    db: Session,
) -> None:
    _company(db, "ZQDIFF1")
    screen = _screen(db, None)
    rows = [{"symbol": "ZQDIFF1", "close": 100.0}]
    now = dt.datetime.now(dt.UTC)

    result = alerts_service.diff_screen_matches(screen, rows, now)
    assert result is None
    assert screen.last_match_symbols == ["ZQDIFF1"]
    assert screen.last_evaluated_at == now


def test_diff_screen_matches_reports_only_the_new_entries(db: Session) -> None:
    _company(db, "ZQDIFF1")
    _company(db, "ZQDIFF2")
    screen = _screen(db, None)
    now = dt.datetime.now(dt.UTC)

    # Baseline run: only ZQDIFF1 matches.
    alerts_service.diff_screen_matches(screen, [{"symbol": "ZQDIFF1", "close": 100.0}], now)

    # Second run: ZQDIFF2 newly matches too.
    new_symbols = alerts_service.diff_screen_matches(
        screen,
        [{"symbol": "ZQDIFF1", "close": 100.0}, {"symbol": "ZQDIFF2", "close": 50.0}],
        now,
    )
    assert new_symbols == ["ZQDIFF2"]
    assert screen.last_match_symbols == ["ZQDIFF1", "ZQDIFF2"]

    # Third run, nothing new: empty list, not None (still a real diff).
    unchanged = alerts_service.diff_screen_matches(
        screen,
        [{"symbol": "ZQDIFF1", "close": 100.0}, {"symbol": "ZQDIFF2", "close": 50.0}],
        now,
    )
    assert unchanged == []


def test_apply_screener_trigger_evaluation_records_a_trigger(db: Session) -> None:
    alice = _account(db, "zq-screentrigger-fire@example.com")
    screen = _screen(db, alice.id)
    alert = (
        db.query(Alert)
        .filter(
            Alert.id
            == uuid_module.UUID(
                alerts_service.create_alert(
                    db, alice.id, {"type": "screener_trigger", "screen_id": str(screen.id)}
                )["id"]
            )
        )
        .one()
    )
    now = dt.datetime.now(dt.UTC)

    assert alerts_service.apply_screener_trigger_evaluation(db, alert, None, now) is False
    assert alerts_service.apply_screener_trigger_evaluation(db, alert, [], now) is False
    assert alerts_service.apply_screener_trigger_evaluation(db, alert, ["ZQNEW"], now) is True
    db.commit()

    assert alert.last_triggered_at == now
    trigger = db.query(AlertTrigger).filter(AlertTrigger.alert_id == alert.id).one()
    assert trigger.snapshot_value == "ZQNEW"


def test_screener_trigger_alert_fires_end_to_end_via_the_worker(db: Session, monkeypatch) -> None:
    """
    The prompt's own named verify item: a screener_trigger alert fires
    when a stock newly matches a saved screen, with a real DB
    before/after. Asserted by this alert's own trigger count and
    membership in the recipients set (not the job's global fired
    count), since the real database may hold other users' alerts that
    this same job run also evaluates.
    """
    from app import worker

    _company(db, "ZQTRIG1")
    _company(db, "ZQTRIG2")
    alice = _account(db, "zq-screentrigger-e2e@example.com")
    screen = _screen(db, alice.id)
    created = alerts_service.create_alert(
        db,
        alice.id,
        {"type": "screener_trigger", "screen_id": str(screen.id)},
        notify_email=True,
    )
    alert = db.query(Alert).filter(Alert.id == uuid_module.UUID(created["id"])).one()

    monkeypatch.setattr(
        worker,
        "get_cached_snapshot",
        lambda _db: ([{"symbol": "ZQTRIG1", "close": 100.0}], None),
    )
    sent: list[dict] = []
    monkeypatch.setattr(
        worker.email_service, "send_alert_digest_email", lambda **kwargs: sent.append(kwargs)
    )

    # First run establishes the baseline (ZQTRIG1 already matches) --
    # must not fire, since nothing is "new" relative to an unset baseline.
    worker._evaluate_alerts(db)
    db.refresh(screen)
    assert screen.last_match_symbols == ["ZQTRIG1"]
    assert _triggers(db, alert) == 0

    # Second run: ZQTRIG2 newly enters the screen.
    monkeypatch.setattr(
        worker,
        "get_cached_snapshot",
        lambda _db: (
            [{"symbol": "ZQTRIG1", "close": 100.0}, {"symbol": "ZQTRIG2", "close": 50.0}],
            None,
        ),
    )
    worker._evaluate_alerts(db)

    assert _triggers(db, alert) == 1
    db.refresh(screen)
    assert screen.last_match_symbols == ["ZQTRIG1", "ZQTRIG2"]

    recipients = {call["to"] for call in sent}
    assert "zq-screentrigger-e2e@example.com" in recipients


def test_screener_trigger_diff_runs_once_per_screen_not_once_per_alert(
    db: Session, monkeypatch
) -> None:
    """
    Two users on the same public screen must not compute (or pay for)
    the diff twice in one evaluation pass. Asserted by membership (see
    test_daily_digest_diff_runs_once_per_screen_across_users' docstring)
    -- counts calls for this specific screen, since the real database
    may hold other users' screener_trigger alerts on other screens.
    """
    from app import worker

    _company(db, "ZQSHARE1")
    alice = _account(db, "zq-sharedscreen-alice@example.com")
    bob = _account(db, "zq-sharedscreen-bob@example.com")
    screen = _screen(db, alice.id, is_public=True)
    alerts_service.create_alert(
        db, alice.id, {"type": "screener_trigger", "screen_id": str(screen.id)}
    )
    alerts_service.create_alert(
        db, bob.id, {"type": "screener_trigger", "screen_id": str(screen.id)}
    )

    calls_for_screen = 0
    real_diff = alerts_service.diff_screen_matches

    def _counting_diff(screen_arg, rows, now):
        nonlocal calls_for_screen
        if screen_arg.id == screen.id:
            calls_for_screen += 1
        return real_diff(screen_arg, rows, now)

    monkeypatch.setattr(alerts_service, "diff_screen_matches", _counting_diff)
    monkeypatch.setattr(
        worker, "get_cached_snapshot", lambda _db: ([{"symbol": "ZQSHARE1", "close": 1.0}], None)
    )
    monkeypatch.setattr(worker.email_service, "send_alert_digest_email", lambda **kwargs: None)

    worker._evaluate_alerts(db)

    assert calls_for_screen == 1


# --------------------------------------------------------------------------
# Prompt 20 -- daily digest: screen changes, and the read-only ordering
# --------------------------------------------------------------------------


def test_preview_screen_diff_establishes_a_baseline_on_first_look(db: Session) -> None:
    """Without this, a screen watched only by the digest -- no
    screener_trigger alert ever created on it -- would never get a
    baseline established at all, and so would never report anything."""
    _company(db, "ZQPREVIEWFIRST")
    screen = _screen(db, None)
    now = dt.datetime.now(dt.UTC)

    result = alerts_service.preview_screen_diff(
        screen, [{"symbol": "ZQPREVIEWFIRST", "close": 1.0}], now
    )
    assert result is None
    assert screen.last_match_symbols == ["ZQPREVIEWFIRST"]


def test_preview_screen_diff_does_not_mutate_an_established_baseline(db: Session) -> None:
    """The whole reason preview_screen_diff exists rather than reusing
    diff_screen_matches for the digest: the digest runs before the
    alert-evaluation job each day, and must not consume the diff first."""
    _company(db, "ZQPREVIEW1")
    screen = _screen(db, None)
    now = dt.datetime.now(dt.UTC)

    # Establish a real baseline via the mutating function first.
    alerts_service.diff_screen_matches(screen, [{"symbol": "ZQPREVIEW1", "close": 1.0}], now)
    assert screen.last_match_symbols == ["ZQPREVIEW1"]

    _company(db, "ZQPREVIEW2")
    rows = [{"symbol": "ZQPREVIEW1", "close": 1.0}, {"symbol": "ZQPREVIEW2", "close": 2.0}]

    preview = alerts_service.preview_screen_diff(screen, rows, now)
    assert preview == ["ZQPREVIEW2"]
    # Unchanged -- preview must not have advanced the baseline.
    assert screen.last_match_symbols == ["ZQPREVIEW1"]
    assert alerts_service.preview_screen_diff(screen, rows, now) == ["ZQPREVIEW2"]  # repeatable

    # The mutating function, called after, sees the same real diff --
    # proof the digest running first didn't rob the alert job of it.
    real = alerts_service.diff_screen_matches(screen, rows, now)
    assert real == ["ZQPREVIEW2"]
    assert screen.last_match_symbols == ["ZQPREVIEW1", "ZQPREVIEW2"]


def test_screens_for_digest_includes_owned_and_alerted_screens(db: Session) -> None:
    alice = _account(db, "zq-digest-screens@example.com")
    bob = _account(db, "zq-digest-screens-bob@example.com")
    owned = _screen(db, alice.id)
    public_of_bobs = _screen(db, bob.id, is_public=True)
    preset = _screen(db, None, is_preset=True)

    alerts_service.create_alert(
        db, alice.id, {"type": "screener_trigger", "screen_id": str(public_of_bobs.id)}
    )

    screens = alerts_service.screens_for_digest(db, alice.id)
    screen_ids = {s.id for s in screens}
    assert owned.id in screen_ids
    assert public_of_bobs.id in screen_ids
    assert preset.id not in screen_ids  # presets aren't personal
    assert len(screens) == 2  # no duplicates


def test_daily_digest_reports_screen_changes(db: Session, monkeypatch) -> None:
    """
    Asserted by membership (see test_daily_digest_diff_runs_once_per_
    screen_across_users' docstring): the real database may hold other
    verified accounts with their own real watchlist moves/news, which
    build_digest reads straight from PriceHistory/NewsArticle
    unaffected by this test's snapshot monkeypatch -- so `sent` is not
    guaranteed empty or singleton overall.
    """
    from app import worker

    _company(db, "ZQDIGEST1")
    account = _account(db, "zq-digest-e2e@example.com")
    screen = _screen(db, account.id)

    monkeypatch.setattr(
        worker, "get_cached_snapshot", lambda _db: ([{"symbol": "ZQDIGEST1", "close": 1.0}], None)
    )
    sent: list[dict] = []
    monkeypatch.setattr(
        worker.email_service, "send_daily_digest_email", lambda **kwargs: sent.append(kwargs)
    )

    # First run establishes the baseline -- nothing to report yet.
    worker._send_daily_digest(db)
    assert "zq-digest-e2e@example.com" not in {c["to"] for c in sent}

    # Second run: a new symbol enters the screen.
    _company(db, "ZQDIGEST2")
    monkeypatch.setattr(
        worker,
        "get_cached_snapshot",
        lambda _db: (
            [{"symbol": "ZQDIGEST1", "close": 1.0}, {"symbol": "ZQDIGEST2", "close": 2.0}],
            None,
        ),
    )
    worker._send_daily_digest(db)

    mine = [c for c in sent if c["to"] == "zq-digest-e2e@example.com"]
    assert len(mine) == 1
    assert mine[0]["screen_changes"] == [{"screen_name": screen.name, "new_symbols": ["ZQDIGEST2"]}]


def test_daily_digest_counts_email_bounce_without_raising(db: Session, monkeypatch) -> None:
    """A per-recipient email rejection must be caught and counted as a
    `bounced`, not propagated -- one bad address can't crash the run or
    stop the other users' digests. See _send_daily_digest's docstring."""
    from app import worker

    _company(db, "ZQBOUNCE1")
    account = _account(db, "zq-digest-bounce@example.com")
    _screen(db, account.id)

    # Baseline run so the screen has a remembered membership.
    monkeypatch.setattr(
        worker, "get_cached_snapshot", lambda _db: ([{"symbol": "ZQBOUNCE1", "close": 1.0}], None)
    )
    worker._send_daily_digest(db)

    # A new symbol enters the screen, and every email now bounces.
    _company(db, "ZQBOUNCE2")
    monkeypatch.setattr(
        worker,
        "get_cached_snapshot",
        lambda _db: (
            [{"symbol": "ZQBOUNCE1", "close": 1.0}, {"symbol": "ZQBOUNCE2", "close": 2.0}],
            None,
        ),
    )

    def _raise(**_kwargs):
        raise RuntimeError("Invalid `to` field")

    monkeypatch.setattr(worker.email_service, "send_daily_digest_email", _raise)

    # Does not raise; the bounce is counted.
    sent, bounced = worker._send_daily_digest(db)
    assert bounced >= 1
    assert sent == 0


def test_daily_digest_skips_unverified_and_inactive_accounts(db: Session, monkeypatch) -> None:
    from app import worker

    _company(db, "ZQDIGESTSKIP")
    unverified = _account(db, "zq-digest-unverified@example.com")
    unverified.email_verified = False
    inactive = _account(db, "zq-digest-inactive@example.com")
    inactive.is_active = False
    db.commit()
    _screen(db, unverified.id)
    _screen(db, inactive.id)

    monkeypatch.setattr(
        worker,
        "get_cached_snapshot",
        lambda _db: ([{"symbol": "ZQDIGESTSKIP", "close": 1.0}], None),
    )
    sent: list[dict] = []
    monkeypatch.setattr(
        worker.email_service, "send_daily_digest_email", lambda **kwargs: sent.append(kwargs)
    )

    worker._send_daily_digest(db)
    worker._send_daily_digest(db)  # second run so a real diff is possible

    recipients = {c["to"] for c in sent}
    assert "zq-digest-unverified@example.com" not in recipients
    assert "zq-digest-inactive@example.com" not in recipients


def test_daily_digest_diff_runs_once_per_screen_across_users(db: Session, monkeypatch) -> None:
    """
    Asserted by membership, like the other worker-job tests in this
    file (e.g. test_job_emails_only_verified_opted_in_users): the real
    database may hold other users' accounts and screens (this job
    evaluates all of them), so this counts calls for the one screen
    this test cares about, not calls overall.
    """
    from app import worker

    _company(db, "ZQDIGESTSHARED")
    alice = _account(db, "zq-digest-shared-alice@example.com")
    bob = _account(db, "zq-digest-shared-bob@example.com")
    shared = _screen(db, alice.id, is_public=True)
    alerts_service.create_alert(
        db, bob.id, {"type": "screener_trigger", "screen_id": str(shared.id)}
    )

    calls_for_shared = 0
    real_preview = alerts_service.preview_screen_diff

    def _counting_preview(screen_arg, rows, now):
        nonlocal calls_for_shared
        if screen_arg.id == shared.id:
            calls_for_shared += 1
        return real_preview(screen_arg, rows, now)

    monkeypatch.setattr(alerts_service, "preview_screen_diff", _counting_preview)
    monkeypatch.setattr(
        worker,
        "get_cached_snapshot",
        lambda _db: ([{"symbol": "ZQDIGESTSHARED", "close": 1.0}], None),
    )
    monkeypatch.setattr(worker.email_service, "send_daily_digest_email", lambda **kwargs: None)

    worker._send_daily_digest(db)

    assert calls_for_shared == 1


# --------------------------------------------------------------------------
# Prompt 20 -- anti-spam: cooldown + exponential backoff
# --------------------------------------------------------------------------
#
# should_notify is a pure function (no DB), so these assert the exact
# mechanism -- an alternating multi-day flap collapses to one
# notification -- rather than a loose upper bound that would pass even
# if the cooldown code did nothing at all.


def test_should_notify_true_on_first_ever_fire() -> None:
    now = dt.datetime(2026, 8, 10, tzinfo=dt.UTC)
    assert alerts_service.should_notify(None, backoff_level=0, now=now) is True


def test_should_notify_blocks_a_48h_flap_at_the_base_cooldown() -> None:
    # The fastest possible flap under once-daily evaluation: met (day 1)
    # -> not-met (day 2, no fire) -> met (day 3) -- 48h apart. This is
    # exactly the pattern BASE_COOLDOWN_HOURS must be set above.
    first_fire = dt.datetime(2026, 8, 1, tzinfo=dt.UTC)
    second_fire = first_fire + dt.timedelta(hours=48)
    assert alerts_service.should_notify(first_fire, backoff_level=0, now=second_fire) is False


def test_should_notify_allows_a_fire_once_the_cooldown_has_elapsed() -> None:
    first_fire = dt.datetime(2026, 8, 1, tzinfo=dt.UTC)
    later = first_fire + dt.timedelta(hours=alerts_service.BASE_COOLDOWN_HOURS + 1)
    assert alerts_service.should_notify(first_fire, backoff_level=0, now=later) is True


def test_should_notify_backoff_widens_the_cooldown_window() -> None:
    first_fire = dt.datetime(2026, 8, 1, tzinfo=dt.UTC)
    # At backoff_level=1 the window has doubled -- a gap that would have
    # cleared level 0's cooldown must not clear level 1's.
    doubled = first_fire + dt.timedelta(hours=alerts_service.BASE_COOLDOWN_HOURS + 1)
    assert alerts_service.should_notify(first_fire, backoff_level=1, now=doubled) is False


def test_alternating_daily_flap_collapses_to_one_notification(db: Session) -> None:
    """
    The mechanism-level version of the prompt's own "50-crossing flap
    produces <= 1 message" test. Drives apply_evaluation/
    apply_notify_decision directly across 10 simulated days (each call
    takes an explicit `now`, so this needs no clock monkeypatching) with
    a metric alert flapping met/not-met every single day, and asserts
    the number of *notifications* -- not AlertTrigger rows, which
    correctly keep recording every genuine edge-trigger regardless of
    the cooldown.
    """
    _company(db)
    alert = _alert(db, _account(db, "zq-flap@example.com").id)
    condition = alerts_service.parse_condition(alert.condition_json)

    start = dt.datetime(2026, 8, 1, 14, 30, tzinfo=dt.UTC)
    notifications = 0
    for day in range(10):
        now = start + dt.timedelta(days=day)
        # Alternate met (even days) / not-met (odd days).
        close = 900.0 if day % 2 == 0 else 1100.0
        previous_triggered_at = alert.last_triggered_at
        evaluation = alerts_service.evaluate_alert(db, alert, condition, {SYM: {"close": close}})
        if not alerts_service.apply_evaluation(db, alert, evaluation, now=now):
            continue
        if alerts_service.apply_notify_decision(alert, previous_triggered_at, now):
            notifications += 1
    db.commit()

    # 5 genuine edge-triggers (days 0, 2, 4, 6, 8 each transition
    # not-met -> met) are all recorded as AlertTrigger history...
    assert _triggers(db, alert) == 5
    # ...but the 72h base cooldown collapses the notifications: only the
    # very first (day 0, nothing to cool down from) is eligible.
    assert notifications == 1


def test_job_writes_an_in_app_notification_even_when_email_is_off(db: Session, monkeypatch) -> None:
    """In-app is unconditional -- unlike email, it doesn't require
    notify_email to be set, and it isn't gated on email_verified
    either, since it never leaves the app."""
    from app import worker

    _company(db)
    account = _account(db, "zq-notif-wiring@example.com")
    account.email_verified = False
    db.commit()
    alerts_service.create_alert(
        db,
        account.id,
        {"type": "metric", "metric": "close", "operator": "lt", "value": 1000},
        symbol=SYM,
        notify_email=False,
    )

    monkeypatch.setattr(
        worker, "get_cached_snapshot", lambda _db: ([{"symbol": SYM, "close": 900.0}], None)
    )
    monkeypatch.setattr(worker.email_service, "send_alert_digest_email", lambda **kwargs: None)

    worker._evaluate_alerts(db)

    notifications = notifications_service.list_notifications(db, account.id)
    assert len(notifications) == 1
    assert notifications[0]["kind"] == "alert"
    assert SYM in notifications[0]["body"]


def test_daily_digest_writes_an_in_app_notification(db: Session, monkeypatch) -> None:
    from app import worker

    _company(db, "ZQNOTIFDIGEST")
    account = _account(db, "zq-notif-digest-wiring@example.com")
    screen = _screen(db, account.id)

    monkeypatch.setattr(
        worker,
        "get_cached_snapshot",
        lambda _db: ([{"symbol": "ZQNOTIFDIGEST", "close": 1.0}], None),
    )
    monkeypatch.setattr(worker.email_service, "send_daily_digest_email", lambda **kwargs: None)

    worker._send_daily_digest(db)  # first run: establishes the screen baseline only

    _company(db, "ZQNOTIFDIGEST2")
    monkeypatch.setattr(
        worker,
        "get_cached_snapshot",
        lambda _db: (
            [
                {"symbol": "ZQNOTIFDIGEST", "close": 1.0},
                {"symbol": "ZQNOTIFDIGEST2", "close": 2.0},
            ],
            None,
        ),
    )
    worker._send_daily_digest(db)

    notifications = notifications_service.list_notifications(db, account.id)
    assert len(notifications) == 1
    assert notifications[0]["kind"] == "digest"
    assert screen.name  # sanity: the screen this digest is about still exists


def test_job_emails_only_verified_opted_in_users(db: Session, monkeypatch) -> None:
    """
    Three alerts on the same true condition, three different delivery
    situations. Asserted by membership: the real database may hold other
    users' alerts, and this job evaluates all of them.
    """
    from app import worker

    _company(db)
    opted_in = _account(db, "zq-mail-yes@example.com")
    opted_out = _account(db, "zq-mail-no@example.com")
    unverified = _account(db, "zq-mail-unverified@example.com")
    unverified.email_verified = False
    db.commit()

    condition = {"type": "metric", "metric": "close", "operator": "lt", "value": 1000}
    for account, notify in ((opted_in, True), (opted_out, False), (unverified, True)):
        alerts_service.create_alert(db, account.id, condition, symbol=SYM, notify_email=notify)

    sent: list[dict] = []
    monkeypatch.setattr(
        worker, "get_cached_snapshot", lambda _db: ([{"symbol": SYM, "close": 900.0}], None)
    )
    monkeypatch.setattr(
        worker.email_service,
        "send_alert_digest_email",
        lambda **kwargs: sent.append(kwargs),
    )

    worker._evaluate_alerts(db)

    recipients = {call["to"] for call in sent}
    assert "zq-mail-yes@example.com" in recipients
    # Opting out of email does not opt out of the alert itself -- it still
    # fired and is still in the in-app history.
    assert "zq-mail-no@example.com" not in recipients
    # An unverified address is one we have no evidence the owner asked for.
    assert "zq-mail-unverified@example.com" not in recipients

    opted_out_alert = db.query(Alert).filter(Alert.user_id == opted_out.id).one()
    assert opted_out_alert.last_triggered_at is not None


def test_job_sends_one_digest_per_user_not_one_per_alert(db: Session, monkeypatch) -> None:
    from app import worker

    _company(db)
    db.add(Company(symbol="ZQALERT2", name="ZQ Second Co", sector="IT"))
    db.commit()

    account = _account(db, "zq-digest@example.com")
    condition = {"type": "metric", "metric": "close", "operator": "lt", "value": 1000}
    alerts_service.create_alert(db, account.id, condition, symbol=SYM, notify_email=True)
    alerts_service.create_alert(db, account.id, condition, symbol="ZQALERT2", notify_email=True)

    sent: list[dict] = []
    monkeypatch.setattr(
        worker,
        "get_cached_snapshot",
        lambda _db: (
            [{"symbol": SYM, "close": 900.0}, {"symbol": "ZQALERT2", "close": 800.0}],
            None,
        ),
    )
    monkeypatch.setattr(
        worker.email_service, "send_alert_digest_email", lambda **kwargs: sent.append(kwargs)
    )

    worker._evaluate_alerts(db)

    mine = [call for call in sent if call["to"] == "zq-digest@example.com"]
    assert len(mine) == 1  # one email...
    assert len(mine[0]["lines"]) == 2  # ...listing both


def test_job_is_idempotent_across_runs(db: Session, monkeypatch) -> None:
    # The property that makes a daily cron safe: running it twice against
    # unchanged data must not notify twice.
    from app import worker

    _company(db)
    account = _account(db, "zq-idempotent@example.com")
    alerts_service.create_alert(
        db,
        account.id,
        {"type": "metric", "metric": "close", "operator": "lt", "value": 1000},
        symbol=SYM,
        notify_email=True,
    )

    sent: list[dict] = []
    monkeypatch.setattr(
        worker, "get_cached_snapshot", lambda _db: ([{"symbol": SYM, "close": 900.0}], None)
    )
    monkeypatch.setattr(
        worker.email_service, "send_alert_digest_email", lambda **kwargs: sent.append(kwargs)
    )

    worker._evaluate_alerts(db)
    worker._evaluate_alerts(db)

    assert len([c for c in sent if c["to"] == "zq-idempotent@example.com"]) == 1


def test_job_skips_an_unparseable_stored_condition(db: Session, monkeypatch) -> None:
    # A row edited outside the API, or a metric retired from the registry.
    # One bad row must not abort the run for everyone else.
    from app import worker

    _company(db)
    account = _account(db, "zq-badrow@example.com")
    db.add(Alert(user_id=account.id, symbol=SYM, condition_json={"type": "nonsense"}))
    db.commit()

    monkeypatch.setattr(
        worker, "get_cached_snapshot", lambda _db: ([{"symbol": SYM, "close": 900.0}], None)
    )
    monkeypatch.setattr(worker.email_service, "send_alert_digest_email", lambda **kwargs: None)

    _fired, skipped = worker._evaluate_alerts(db)
    assert skipped >= 1


# --------------------------------------------------------------------------
# HTTP surface -- the same isolation, verified through the real routes
# --------------------------------------------------------------------------
#
# The service tests above prove the mechanism; these prove it's actually
# wired to it. `client` is depended on to trigger conftest's dependency
# override, so the two TestClients below share one transactional session
# while holding separate cookie jars -- the same arrangement as
# test_isolation.py.

CONDITION = {"type": "metric", "metric": "close", "operator": "lt", "value": 100}


def _signup(client: TestClient, email: str) -> None:
    resp = client.post(
        "/auth/signup",
        json={
            "email": email,
            "password": "correct-horse-battery-staple",
            "consent_given": True,
            "consent_version": "v1",
        },
    )
    assert resp.status_code == 201, resp.text


def _create(client: TestClient, symbol: str = SYM) -> str:
    csrf = client.cookies.get(CSRF_COOKIE)
    resp = client.post(
        "/alerts",
        json={"symbol": symbol, "condition": CONDITION},
        headers={CSRF_HEADER: csrf},
    )
    assert resp.status_code == 201, resp.text
    return resp.json()["alert"]["id"]


def test_alerts_require_authentication(client: TestClient) -> None:
    anon = TestClient(app)
    assert anon.get("/alerts").status_code == 401
    assert anon.post("/alerts", json={"symbol": SYM, "condition": CONDITION}).status_code in (
        401,
        403,
    )


def test_create_requires_csrf_header(client: TestClient, db: Session) -> None:
    _company(db)
    owner = TestClient(app)
    _signup(owner, "zq-csrf@example.com")
    # Authenticated, cookie present, header missing -- the double-submit
    # check is the whole defence here.
    resp = owner.post("/alerts", json={"symbol": SYM, "condition": CONDITION})
    assert resp.status_code == 403


def test_alert_endpoints_carry_the_disclaimer(client: TestClient, db: Session) -> None:
    _company(db)
    owner = TestClient(app)
    _signup(owner, "zq-disclaimer@example.com")
    alert_id = _create(owner)

    for path in ("/alerts", f"/alerts/{alert_id}/triggers"):
        resp = owner.get(path)
        assert resp.status_code == 200, path
        assert resp.json()["disclaimer"], path  # CLAUDE.md rule 4


def test_cross_user_access_over_http_is_404_not_a_leak(client: TestClient, db: Session) -> None:
    _company(db)
    alice = TestClient(app)
    bob = TestClient(app)
    _signup(alice, "zq-http-alice@example.com")
    _signup(bob, "zq-http-bob@example.com")

    alert_id = _create(alice)

    # Bob holds a real alert id. Reading its history, and deleting it,
    # must both fail -- and must look identical to a made-up id, so the
    # response can't be used to learn which ids exist.
    assert bob.get(f"/alerts/{alert_id}/triggers").status_code == 404
    assert bob.get(f"/alerts/{uuid_module.uuid4()}/triggers").status_code == 404

    csrf_b = bob.cookies.get(CSRF_COOKIE)
    assert bob.delete(f"/alerts/{alert_id}", headers={CSRF_HEADER: csrf_b}).status_code == 404

    # And it genuinely survives from Alice's side.
    assert [a["id"] for a in alice.get("/alerts").json()["alerts"]] == [alert_id]
    assert bob.get("/alerts").json()["alerts"] == []


def test_unknown_symbol_over_http_is_404_not_500(client: TestClient, db: Session) -> None:
    owner = TestClient(app)
    _signup(owner, "zq-http-badsymbol@example.com")
    csrf = owner.cookies.get(CSRF_COOKIE)
    resp = owner.post(
        "/alerts",
        json={"symbol": "ZQNOSUCHCO", "condition": CONDITION},
        headers={CSRF_HEADER: csrf},
    )
    assert resp.status_code == 404


def test_invalid_condition_over_http_is_422(client: TestClient, db: Session) -> None:
    _company(db)
    owner = TestClient(app)
    _signup(owner, "zq-http-invalid@example.com")
    csrf = owner.cookies.get(CSRF_COOKIE)
    resp = owner.post(
        "/alerts",
        json={"symbol": SYM, "condition": {"type": "eval", "expr": "1+1"}},
        headers={CSRF_HEADER: csrf},
    )
    assert resp.status_code == 422


def test_screener_trigger_over_http_needs_no_symbol(client: TestClient, db: Session) -> None:
    owner = TestClient(app)
    _signup(owner, "zq-http-screentrigger@example.com")

    share_resp = owner.post(
        "/screener/share",
        json={
            "name": "HTTP Test Screen",
            "type": "fundamental",
            "query": _ANY_POSITIVE_CLOSE_QUERY,
        },
    )
    assert share_resp.status_code == 201, share_resp.text
    mine_resp = owner.get("/screener/screens/mine")
    assert mine_resp.status_code == 200, mine_resp.text
    screen_id = mine_resp.json()[0]["id"]

    csrf = owner.cookies.get(CSRF_COOKIE)
    resp = owner.post(
        "/alerts",
        json={"condition": {"type": "screener_trigger", "screen_id": screen_id}},
        headers={CSRF_HEADER: csrf},
    )
    assert resp.status_code == 201, resp.text
    assert resp.json()["alert"]["symbol"] is None
    assert resp.json()["alert"]["screen_id"] == screen_id
