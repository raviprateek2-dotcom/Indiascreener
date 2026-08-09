"""
Admin dashboard API -- BUILD_PLAN.md Prompt 11. Every route below is
gated on get_current_admin (403 for a signed-in non-admin, 401 signed
out) -- see app/services/admin.py's module docstring for why that's the
real security boundary and the frontend's is_admin check is UX only.

Every mutating route also writes to ops.audit_log (app.services.audit,
already built in Prompt 2 for auth events, reused here rather than
building a second logging path). The acting admin's id lives in
`details_json`, not `user_id` -- `user_id` on an audit row means "who
this event is about," consistent with how login/password-change events
already use it, so an admin disabling someone else's account is an event
*about that account*, with the admin recorded as the actor in the
details.
"""

from __future__ import annotations

import uuid

from fastapi import APIRouter, Depends, HTTPException, Request, Response, status
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app.api.deps import get_client_ip, get_current_admin, get_db, verify_csrf
from app.models.ops import DataQualityFlag
from app.models.users import Account
from app.services import admin as admin_service
from app.services.audit import record_event

router = APIRouter(prefix="/admin", tags=["admin"])


class RetriggerRequest(BaseModel):
    job_type: str


class ReviewFlagResponse(BaseModel):
    id: int
    reviewed: bool

    model_config = {"from_attributes": True}


# --- ingestion health -------------------------------------------------


@router.get("/job-runs")
def get_job_runs(
    db: Session = Depends(get_db), _admin: Account = Depends(get_current_admin)
) -> dict:
    return admin_service.job_runs_summary(db)


@router.post("/ingestion/retrigger", dependencies=[Depends(verify_csrf)])
async def retrigger_ingestion(
    body: RetriggerRequest,
    request: Request,
    db: Session = Depends(get_db),
    admin: Account = Depends(get_current_admin),
) -> dict:
    try:
        job_id = await admin_service.retrigger_job(body.job_type)
    except admin_service.UnknownJobTypeError as exc:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, str(exc)) from exc

    record_event(
        db,
        event_type="admin_retrigger_ingestion",
        user_id=None,
        ip_address=get_client_ip(request),
        details={"admin_id": str(admin.id), "job_type": body.job_type, "job_id": job_id},
    )
    return {"job_type": body.job_type, "job_id": job_id}


# --- data quality review queue -----------------------------------------


@router.get("/data-quality-flags")
def get_data_quality_flags(
    reviewed: bool | None = False,
    symbol: str | None = None,
    db: Session = Depends(get_db),
    _admin: Account = Depends(get_current_admin),
) -> list[dict]:
    return admin_service.list_data_quality_flags(db, reviewed=reviewed, symbol=symbol)


@router.post(
    "/data-quality-flags/{flag_id}/review",
    response_model=ReviewFlagResponse,
    dependencies=[Depends(verify_csrf)],
)
def review_data_quality_flag(
    flag_id: int,
    request: Request,
    db: Session = Depends(get_db),
    admin: Account = Depends(get_current_admin),
) -> DataQualityFlag:
    flag = admin_service.review_data_quality_flag(db, flag_id)
    if flag is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Data quality flag not found")

    record_event(
        db,
        event_type="admin_review_data_quality_flag",
        user_id=None,
        ip_address=get_client_ip(request),
        details={"admin_id": str(admin.id), "flag_id": flag_id, "symbol": flag.symbol},
    )
    return flag


# --- community screens: reports and takedown (Prompt 17 Slice C) ------


@router.get("/screen-reports")
def get_screen_reports(
    status_filter: str = "pending",
    db: Session = Depends(get_db),
    _admin: Account = Depends(get_current_admin),
) -> list[dict]:
    return admin_service.list_screen_reports(db, status_filter=status_filter)


@router.post("/screen-reports/{report_id}/takedown", dependencies=[Depends(verify_csrf)])
def takedown_screen(
    report_id: int,
    request: Request,
    db: Session = Depends(get_db),
    admin: Account = Depends(get_current_admin),
) -> dict:
    screen = admin_service.takedown_screen(db, report_id=report_id)
    if screen is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Report not found")

    record_event(
        db,
        event_type="admin_takedown_screen",
        user_id=None,
        ip_address=get_client_ip(request),
        details={"admin_id": str(admin.id), "report_id": report_id, "screen_id": str(screen.id)},
    )
    return {"message": "Screen unpublished", "share_slug": screen.share_slug}


@router.post("/screen-reports/{report_id}/dismiss", dependencies=[Depends(verify_csrf)])
def dismiss_screen_report(
    report_id: int,
    request: Request,
    db: Session = Depends(get_db),
    admin: Account = Depends(get_current_admin),
) -> dict:
    dismissed = admin_service.dismiss_screen_report(db, report_id=report_id)
    if not dismissed:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Report not found")

    record_event(
        db,
        event_type="admin_dismiss_screen_report",
        user_id=None,
        ip_address=get_client_ip(request),
        details={"admin_id": str(admin.id), "report_id": report_id},
    )
    return {"message": "Report dismissed"}


# --- IndianAPI budget usage ---------------------------------------------


@router.get("/api-usage")
def get_api_usage(
    month: str | None = None,
    db: Session = Depends(get_db),
    _admin: Account = Depends(get_current_admin),
) -> dict:
    return admin_service.api_usage_summary(db, month=month)


# --- account management --------------------------------------------------


@router.get("/accounts")
def get_accounts(
    search: str | None = None,
    offset: int = 0,
    db: Session = Depends(get_db),
    _admin: Account = Depends(get_current_admin),
) -> list[dict]:
    return admin_service.list_accounts(db, search=search, offset=offset)


def _handle_self_target(exc: admin_service.SelfTargetError) -> HTTPException:
    return HTTPException(status.HTTP_400_BAD_REQUEST, str(exc))


@router.post("/accounts/{account_id}/disable", dependencies=[Depends(verify_csrf)])
def disable_account(
    account_id: uuid.UUID,
    request: Request,
    db: Session = Depends(get_db),
    admin: Account = Depends(get_current_admin),
) -> dict:
    try:
        account = admin_service.set_account_active(
            db, admin=admin, target_id=account_id, active=False
        )
    except admin_service.SelfTargetError as exc:
        raise _handle_self_target(exc) from exc
    if account is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Account not found")

    record_event(
        db,
        event_type="admin_disable_account",
        user_id=account.id,
        ip_address=get_client_ip(request),
        details={"admin_id": str(admin.id)},
    )
    return {"id": str(account.id), "is_active": account.is_active}


@router.post("/accounts/{account_id}/reactivate", dependencies=[Depends(verify_csrf)])
def reactivate_account(
    account_id: uuid.UUID,
    request: Request,
    db: Session = Depends(get_db),
    admin: Account = Depends(get_current_admin),
) -> dict:
    try:
        account = admin_service.set_account_active(
            db, admin=admin, target_id=account_id, active=True
        )
    except admin_service.SelfTargetError as exc:
        raise _handle_self_target(exc) from exc
    if account is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Account not found")

    record_event(
        db,
        event_type="admin_reactivate_account",
        user_id=account.id,
        ip_address=get_client_ip(request),
        details={"admin_id": str(admin.id)},
    )
    return {"id": str(account.id), "is_active": account.is_active}


@router.post("/accounts/{account_id}/export", dependencies=[Depends(verify_csrf)])
def export_account(
    account_id: uuid.UUID,
    request: Request,
    db: Session = Depends(get_db),
    admin: Account = Depends(get_current_admin),
) -> Response:
    try:
        result = admin_service.admin_export_account(db, admin=admin, target_id=account_id)
    except admin_service.SelfTargetError as exc:
        raise _handle_self_target(exc) from exc
    if result is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Account not found")
    account, export_json = result

    record_event(
        db,
        event_type="admin_export_account",
        user_id=account.id,
        ip_address=get_client_ip(request),
        details={"admin_id": str(admin.id)},
    )

    return Response(
        content=export_json,
        media_type="application/json",
        headers={
            "Content-Disposition": f"attachment; filename=indiscreener-export-{account.id}.json"
        },
    )


@router.post("/accounts/{account_id}/deletion", dependencies=[Depends(verify_csrf)])
def delete_account(
    account_id: uuid.UUID,
    request: Request,
    db: Session = Depends(get_db),
    admin: Account = Depends(get_current_admin),
) -> dict:
    try:
        account = admin_service.admin_delete_account(db, admin=admin, target_id=account_id)
    except admin_service.SelfTargetError as exc:
        raise _handle_self_target(exc) from exc
    if account is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Account not found")

    record_event(
        db,
        event_type="admin_delete_account",
        user_id=account.id,
        ip_address=get_client_ip(request),
        details={"admin_id": str(admin.id)},
    )
    return {"message": "Account data has been deleted"}
