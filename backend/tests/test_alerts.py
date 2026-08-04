"""
Alerts -- BUILD_PLAN.md Prompt 7.

Weighted deliberately toward the two rules this feature can violate:

- **Rule 3** (no eval/exec): conditions are user-authored JSON, so the
  parser is an attack surface. Tests assert unknown metrics, unknown
  condition types and malformed shapes are all *rejected*, never
  interpreted.
- **Rule 7** (per-user isolation at the query level): `AlertTrigger` has
  no `user_id`, so trigger history is only safe because it joins through
  `Alert`. There are explicit cross-user tests for read and delete --
  the mechanism, not the UI.
"""

from __future__ import annotations

import datetime as dt
import uuid as uuid_module

from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.core.cookies import CSRF_COOKIE, CSRF_HEADER
from app.main import app
from app.models.core import Company
from app.models.market_data import CorporateAction
from app.models.users import Account, Alert, AlertTrigger
from app.services import alerts as alerts_service
from app.services.alerts import (
    CorporateActionCondition,
    InvalidConditionError,
    MetricCondition,
)
from app.services.screener.query import Operator

SYM = "ZQALERT"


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


def _company(db: Session) -> None:
    if db.query(Company).filter(Company.symbol == SYM).first() is None:
        db.add(Company(symbol=SYM, name="ZQ Alert Test Co", sector="IT"))
        db.commit()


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


# --------------------------------------------------------------------------
# Evaluation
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
        db, alice.id, SYM, {"type": "metric", "metric": "close", "operator": "lt", "value": 100}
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
        db, alice.id, SYM, {"type": "metric", "metric": "close", "operator": "lt", "value": 100}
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
        db, alice.id, SYM, {"type": "metric", "metric": "close", "operator": "lt", "value": 100}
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
        db, alice.id, SYM, {"type": "metric", "metric": "close", "operator": "lt", "value": 100}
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
        alerts_service.create_alert(db, alice.id, SYM, {"type": "metric", "metric": "nope"})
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
            "ZQNOSUCHCO",
            {"type": "metric", "metric": "close", "operator": "lt", "value": 100},
        )
    except alerts_service.UnknownSymbolError:
        pass
    else:  # pragma: no cover
        raise AssertionError("expected UnknownSymbolError")


# --------------------------------------------------------------------------
# Edge triggering -- the difference between an alert and daily spam
# --------------------------------------------------------------------------


def _alert(db: Session, user_id: uuid_module.UUID, condition: dict | None = None) -> Alert:
    created = alerts_service.create_alert(
        db,
        user_id,
        SYM,
        condition or {"type": "metric", "metric": "close", "operator": "lt", "value": 1000},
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

    met = alerts_service.evaluate_alert(db, condition, SYM, {"close": 900})
    assert alerts_service.apply_evaluation(db, alert, met) is True
    assert alerts_service.apply_evaluation(db, alert, met) is False
    assert alerts_service.apply_evaluation(db, alert, met) is False
    db.commit()

    assert _triggers(db, alert) == 1


def test_it_fires_again_after_the_condition_goes_false(db: Session) -> None:
    _company(db)
    alert = _alert(db, _account(db, "zq-edge-refire@example.com").id)
    condition = alerts_service.parse_condition(alert.condition_json)

    met = alerts_service.evaluate_alert(db, condition, SYM, {"close": 900})
    not_met = alerts_service.evaluate_alert(db, condition, SYM, {"close": 1100})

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

    met = alerts_service.evaluate_alert(db, condition, SYM, {"close": 900})
    assert alerts_service.apply_evaluation(db, alert, met) is True
    assert alert.last_state_key == alerts_service.MET

    # No snapshot row for this company at all.
    blank = alerts_service.evaluate_alert(db, condition, SYM, None)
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

    first = alerts_service.evaluate_alert(db, condition, SYM, None, today=dt.date(2026, 8, 4))
    assert alerts_service.apply_evaluation(db, alert, first) is True
    # Still inside the first window the next day -- same event, silent.
    assert alerts_service.apply_evaluation(db, alert, first) is False

    # Once the first date has passed, the second is the nearest ahead.
    second = alerts_service.evaluate_alert(db, condition, SYM, None, today=dt.date(2026, 8, 25))
    assert second.key != first.key
    assert alerts_service.apply_evaluation(db, alert, second) is True
    db.commit()

    assert _triggers(db, alert) == 2


def test_a_missed_metric_never_fires(db: Session) -> None:
    _company(db)
    alert = _alert(db, _account(db, "zq-edge-nometric@example.com").id)
    condition = alerts_service.parse_condition(alert.condition_json)

    blank = alerts_service.evaluate_alert(db, condition, SYM, {"close": None})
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
# The evaluation job -- delivery opt-in and consent
# --------------------------------------------------------------------------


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
        alerts_service.create_alert(db, account.id, SYM, condition, notify_email=notify)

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
    alerts_service.create_alert(db, account.id, SYM, condition, notify_email=True)
    alerts_service.create_alert(db, account.id, "ZQALERT2", condition, notify_email=True)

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
        SYM,
        {"type": "metric", "metric": "close", "operator": "lt", "value": 1000},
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
