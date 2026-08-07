"""
Admin dashboard -- BUILD_PLAN.md Prompt 11. Covers the prompt's own
explicit verify step first (a non-admin cannot reach any admin route,
tested directly against the backend, not just hidden from navigation),
then each panel's real behavior, then the two DPDP-adjacent actions
(admin-triggered export/deletion) against the same assertions
test_dpdp.py already uses for the self-service versions, since they
share the underlying service functions and should behave identically
for the target account.
"""

from __future__ import annotations

import datetime as dt
import uuid as uuid_module

from fastapi.testclient import TestClient
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.cookies import CSRF_COOKIE, CSRF_HEADER
from app.main import app
from app.models.ops import ApiUsageLog, AuditLog, DataQualityFlag, JobRun
from app.models.users import Account, AccountDeletionRequest, DataExportRequest, WatchlistItem

# GET routes only take get_current_admin's dependency chain -- no CSRF
# involved, so "signed out" -> 401 and "signed in, not admin" -> 403 are
# both unambiguous. See the module-level test functions below for why
# POST routes need looser assertions in the signed-out case specifically.
GET_ROUTES = [
    "/admin/job-runs",
    "/admin/data-quality-flags",
    "/admin/api-usage",
    "/admin/accounts",
]

# (method, path) for every mutating route -- path params are placeholders;
# rejection happens in dependency resolution, before the handler ever
# looks at them.
_PLACEHOLDER_ACCOUNT_ID = "00000000-0000-0000-0000-000000000000"
POST_ROUTES = [
    ("POST", "/admin/ingestion/retrigger", {"job_type": "ingest_stock_daily"}),
    ("POST", "/admin/data-quality-flags/1/review", None),
    ("POST", f"/admin/accounts/{_PLACEHOLDER_ACCOUNT_ID}/disable", None),
    ("POST", f"/admin/accounts/{_PLACEHOLDER_ACCOUNT_ID}/reactivate", None),
    ("POST", f"/admin/accounts/{_PLACEHOLDER_ACCOUNT_ID}/export", None),
    ("POST", f"/admin/accounts/{_PLACEHOLDER_ACCOUNT_ID}/deletion", None),
]


def _signup(client: TestClient, email: str) -> str:
    response = client.post(
        "/auth/signup",
        json={
            "email": email,
            "password": "correct-horse-battery-staple",
            "consent_given": True,
            "consent_version": "v1",
        },
    )
    assert response.status_code == 201, response.text
    return response.json()["id"]


def _promote_to_admin(db: Session, user_id: str) -> None:
    account = db.get(Account, uuid_module.UUID(user_id))
    assert account is not None
    account.is_admin = True
    db.commit()


def _admin_client(db: Session, email: str = "admin@example.com") -> tuple[TestClient, str]:
    client = TestClient(app)
    user_id = _signup(client, email)
    _promote_to_admin(db, user_id)
    return client, user_id


def _csrf(client: TestClient) -> dict[str, str]:
    token = client.cookies.get(CSRF_COOKIE)
    assert token, "expected a CSRF cookie to be set after signup"
    return {CSRF_HEADER: token}


# --- the prompt's own explicit verify step --------------------------------


def test_signed_out_cannot_reach_any_admin_get_route(client: TestClient) -> None:
    anon = TestClient(app)
    for path in GET_ROUTES:
        response = anon.get(path)
        assert (
            response.status_code == 401
        ), f"{path} should 401 signed out, got {response.status_code}"


def test_signed_out_cannot_reach_any_admin_post_route(client: TestClient) -> None:
    anon = TestClient(app)
    for method, path, body in POST_ROUTES:
        response = anon.request(method, path, json=body)
        # Either verify_csrf or get_current_admin can be the one that
        # rejects first with no CSRF cookie at all present -- both are
        # auth-layer 4xx failures, never a 200. The real property under
        # test (nothing here is reachable signed out) holds regardless
        # of which dependency happens to run first.
        assert response.status_code in (
            401,
            403,
        ), f"{path} should reject signed out, got {response.status_code}"


def test_non_admin_cannot_reach_any_admin_get_route(client: TestClient) -> None:
    non_admin = TestClient(app)
    _signup(non_admin, "not-an-admin@example.com")
    for path in GET_ROUTES:
        response = non_admin.get(path)
        assert (
            response.status_code == 403
        ), f"{path} should 403 a non-admin, got {response.status_code}"


def test_non_admin_cannot_reach_any_admin_post_route(client: TestClient) -> None:
    non_admin = TestClient(app)
    _signup(non_admin, "also-not-admin@example.com")
    headers = _csrf(non_admin)
    for method, path, body in POST_ROUTES:
        response = non_admin.request(method, path, json=body, headers=headers)
        # A real signed-in account has a valid CSRF cookie, so verify_csrf
        # passes and get_current_admin is unambiguously what rejects here.
        assert (
            response.status_code == 403
        ), f"{path} should 403 a non-admin, got {response.status_code}"


# --- ingestion health -------------------------------------------------


def test_job_runs_summary_rolls_up_by_job_type(client: TestClient, db: Session) -> None:
    admin, _ = _admin_client(db, "jobruns-admin@example.com")

    now = dt.datetime.now(dt.UTC)
    db.add_all(
        [
            JobRun(
                job_type="__test_admin_job__",
                started_at=now - dt.timedelta(hours=2),
                completed_at=now - dt.timedelta(hours=2) + dt.timedelta(minutes=5),
                status="success",
                tickers_succeeded=10,
                tickers_failed=0,
            ),
            JobRun(
                job_type="__test_admin_job__",
                started_at=now - dt.timedelta(hours=1),
                completed_at=now - dt.timedelta(hours=1) + dt.timedelta(minutes=5),
                status="failed",
                tickers_succeeded=3,
                tickers_failed=7,
            ),
        ]
    )
    db.commit()

    response = admin.get("/admin/job-runs")
    assert response.status_code == 200
    payload = response.json()

    rollup = next(r for r in payload["rollup"] if r["job_type"] == "__test_admin_job__")
    assert rollup["runs_in_window"] == 2
    assert rollup["succeeded"] == 1
    assert rollup["failed"] == 1
    assert rollup["last_status"] == "failed"  # the more recent of the two


def test_ingestion_retrigger_enqueues_a_real_job(
    client: TestClient, db: Session, monkeypatch
) -> None:
    admin, admin_id = _admin_client(db, "retrigger-admin@example.com")

    calls = []

    class FakeJob:
        job_id = "test-job-id"

    class FakePool:
        async def enqueue_job(self, name, *args, **kwargs):
            calls.append(name)
            return FakeJob()

        async def close(self):
            pass

    async def fake_create_pool(*args, **kwargs):
        return FakePool()

    monkeypatch.setattr("app.services.admin.create_pool", fake_create_pool)

    response = admin.post(
        "/admin/ingestion/retrigger",
        json={"job_type": "ingest_stock_daily"},
        headers=_csrf(admin),
    )
    assert response.status_code == 200, response.text
    assert response.json() == {"job_type": "ingest_stock_daily", "job_id": "test-job-id"}
    assert calls == ["ingest_stock_daily"]

    audit_rows = (
        db.execute(select(AuditLog).where(AuditLog.event_type == "admin_retrigger_ingestion"))
        .scalars()
        .all()
    )
    assert any(
        row.details_json and row.details_json.get("admin_id") == admin_id for row in audit_rows
    )


def test_ingestion_retrigger_rejects_unknown_job_type(client: TestClient, db: Session) -> None:
    admin, _ = _admin_client(db, "badjob-admin@example.com")
    response = admin.post(
        "/admin/ingestion/retrigger",
        json={"job_type": "drop_all_tables"},
        headers=_csrf(admin),
    )
    assert response.status_code == 400


# --- data quality review queue -----------------------------------------


def test_data_quality_flag_review_moves_it_out_of_the_default_queue(
    client: TestClient, db: Session
) -> None:
    admin, admin_id = _admin_client(db, "dq-admin@example.com")

    flag = DataQualityFlag(
        symbol="TCS",
        date=dt.date.today(),
        field="close",
        issue="value outside sanity bounds",
        raw_value="999999",
        reviewed=False,
    )
    db.add(flag)
    db.commit()
    db.refresh(flag)

    unreviewed = admin.get("/admin/data-quality-flags").json()
    assert any(f["id"] == flag.id for f in unreviewed)

    review_response = admin.post(
        f"/admin/data-quality-flags/{flag.id}/review", headers=_csrf(admin)
    )
    assert review_response.status_code == 200
    assert review_response.json()["reviewed"] is True

    unreviewed_after = admin.get("/admin/data-quality-flags").json()
    assert all(f["id"] != flag.id for f in unreviewed_after)

    reviewed_only = admin.get("/admin/data-quality-flags?reviewed=true").json()
    assert any(f["id"] == flag.id for f in reviewed_only)

    audit_rows = (
        db.execute(select(AuditLog).where(AuditLog.event_type == "admin_review_data_quality_flag"))
        .scalars()
        .all()
    )
    assert any(
        row.details_json and row.details_json.get("admin_id") == admin_id for row in audit_rows
    )


def test_review_unknown_flag_is_404(client: TestClient, db: Session) -> None:
    admin, _ = _admin_client(db, "dq404-admin@example.com")
    response = admin.post("/admin/data-quality-flags/999999999/review", headers=_csrf(admin))
    assert response.status_code == 404


# --- IndianAPI budget usage ---------------------------------------------


def test_api_usage_summary_includes_a_seeded_row(client: TestClient, db: Session) -> None:
    admin, _ = _admin_client(db, "usage-admin@example.com")
    month = dt.datetime.now(dt.UTC).strftime("%Y-%m")

    db.add(
        ApiUsageLog(
            provider="indianapi",
            month=month,
            endpoint="__test_admin_endpoint__",
            request_count=42,
        )
    )
    db.commit()

    response = admin.get("/admin/api-usage")
    assert response.status_code == 200
    payload = response.json()
    assert payload["month"] == month
    # total_requests may include real ingestion rows for the current
    # month written outside this test's transaction (conftest.py's own
    # documented reading discipline) -- assert the seeded row is present
    # rather than asserting an absolute total.
    matching = [e for e in payload["by_endpoint"] if e["endpoint"] == "__test_admin_endpoint__"]
    assert matching == [{"endpoint": "__test_admin_endpoint__", "request_count": 42}]


# --- account management --------------------------------------------------


def test_accounts_list_search_and_never_leaks_password_hash(
    client: TestClient, db: Session
) -> None:
    admin, _ = _admin_client(db, "search-admin@example.com")
    _signup(client, "zqfindme@example.com")

    response = admin.get("/admin/accounts?search=zqfindme")
    assert response.status_code == 200
    accounts = response.json()
    assert len(accounts) == 1
    assert accounts[0]["email"] == "zqfindme@example.com"
    assert "password_hash" not in accounts[0]


def test_disable_account_blocks_further_access_and_reactivate_restores_it(
    client: TestClient, db: Session
) -> None:
    admin, admin_id = _admin_client(db, "disable-admin@example.com")
    target = TestClient(app)
    target_id = _signup(target, "disableme@example.com")

    disable_response = admin.post(f"/admin/accounts/{target_id}/disable", headers=_csrf(admin))
    assert disable_response.status_code == 200
    assert disable_response.json() == {"id": target_id, "is_active": False}

    # The target's own still-cookied session should now be rejected --
    # is_active is checked on every authenticated request
    # (app/api/deps.py::get_current_user), not just at login time.
    blocked = target.get("/watchlist")
    assert blocked.status_code == 401

    reactivate_response = admin.post(
        f"/admin/accounts/{target_id}/reactivate", headers=_csrf(admin)
    )
    assert reactivate_response.status_code == 200
    assert reactivate_response.json() == {"id": target_id, "is_active": True}

    restored = target.get("/watchlist")
    assert restored.status_code == 200

    audit_rows = (
        db.execute(
            select(AuditLog).where(
                AuditLog.event_type.in_(["admin_disable_account", "admin_reactivate_account"])
            )
        )
        .scalars()
        .all()
    )
    assert {row.details_json.get("admin_id") for row in audit_rows if row.details_json} == {
        admin_id
    }


def test_disable_reactivate_export_and_deletion_all_block_self_target(
    client: TestClient, db: Session
) -> None:
    admin, admin_id = _admin_client(db, "selftarget-admin@example.com")
    headers = _csrf(admin)

    for path in [
        f"/admin/accounts/{admin_id}/disable",
        f"/admin/accounts/{admin_id}/reactivate",
        f"/admin/accounts/{admin_id}/export",
        f"/admin/accounts/{admin_id}/deletion",
    ]:
        response = admin.post(path, headers=headers)
        assert (
            response.status_code == 400
        ), f"{path} should block a self-target, got {response.status_code}"

    # None of the above should have touched the admin's own account.
    account = db.get(Account, uuid_module.UUID(admin_id))
    assert account.is_active is True
    assert account.email == "selftarget-admin@example.com"


def test_admin_export_matches_self_service_shape(client: TestClient, db: Session) -> None:
    admin, admin_id = _admin_client(db, "export-admin@example.com")
    target = TestClient(app)
    target_id = _signup(target, "exportme@example.com")
    target_csrf = target.cookies.get(CSRF_COOKIE)
    target.post("/watchlist", json={"symbol": "TCS"}, headers={CSRF_HEADER: target_csrf})

    response = admin.post(f"/admin/accounts/{target_id}/export", headers=_csrf(admin))
    assert response.status_code == 200

    import json

    export_data = json.loads(response.content)
    assert export_data["account"]["email"] == "exportme@example.com"
    assert len(export_data["watchlist_items"]) == 1
    assert "password_hash" not in export_data["account"]

    export_requests = (
        db.execute(
            select(DataExportRequest).where(
                DataExportRequest.user_id == uuid_module.UUID(target_id)
            )
        )
        .scalars()
        .all()
    )
    assert any(r.status == "complete" for r in export_requests)


def test_admin_deletion_matches_self_service_behavior(client: TestClient, db: Session) -> None:
    admin, admin_id = _admin_client(db, "delete-admin@example.com")
    target = TestClient(app)
    target_id = _signup(target, "deleteme@example.com")
    target_csrf = target.cookies.get(CSRF_COOKIE)
    target.post("/watchlist", json={"symbol": "TCS"}, headers={CSRF_HEADER: target_csrf})

    response = admin.post(f"/admin/accounts/{target_id}/deletion", headers=_csrf(admin))
    assert response.status_code == 200

    remaining_items = (
        db.execute(
            select(WatchlistItem).where(WatchlistItem.user_id == uuid_module.UUID(target_id))
        )
        .scalars()
        .all()
    )
    assert remaining_items == []

    account = db.get(Account, uuid_module.UUID(target_id))
    assert account is not None  # anonymized, not hard-deleted -- same as self-service
    assert account.email != "deleteme@example.com"
    assert account.is_active is False

    deletion_requests = (
        db.execute(
            select(AccountDeletionRequest).where(
                AccountDeletionRequest.user_id == uuid_module.UUID(target_id)
            )
        )
        .scalars()
        .all()
    )
    assert any(r.status == "complete" for r in deletion_requests)

    audit_rows = (
        db.execute(select(AuditLog).where(AuditLog.event_type == "admin_delete_account"))
        .scalars()
        .all()
    )
    assert any(
        row.details_json and row.details_json.get("admin_id") == admin_id for row in audit_rows
    )


def test_account_actions_on_unknown_id_are_404(client: TestClient, db: Session) -> None:
    admin, _ = _admin_client(db, "unknown404-admin@example.com")
    unknown_id = str(uuid_module.uuid4())
    for path in [
        f"/admin/accounts/{unknown_id}/disable",
        f"/admin/accounts/{unknown_id}/reactivate",
        f"/admin/accounts/{unknown_id}/export",
        f"/admin/accounts/{unknown_id}/deletion",
    ]:
        response = admin.post(path, headers=_csrf(admin))
        assert response.status_code == 404, f"{path} should 404 an unknown account"
