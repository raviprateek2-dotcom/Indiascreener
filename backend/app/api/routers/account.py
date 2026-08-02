"""DPDP data export and account deletion endpoints — see app/services/export.py and deletion.py."""

from __future__ import annotations

from datetime import UTC, datetime

from fastapi import APIRouter, Depends, Response
from sqlalchemy.orm import Session

from app.api.deps import get_current_user, get_db, verify_csrf
from app.models.users import Account, AccountDeletionRequest, DataExportRequest
from app.services import deletion, export

router = APIRouter(prefix="/account", tags=["account"])


@router.post("/export", dependencies=[Depends(verify_csrf)])
def request_data_export(
    db: Session = Depends(get_db), user: Account = Depends(get_current_user)
) -> Response:
    now = datetime.now(UTC)
    export_json = export.build_export_json(db, user)

    db.add(
        DataExportRequest(
            user_id=user.id,
            requested_at=now,
            status="complete",
            completed_at=now,
            export_file_ref=export_json,
        )
    )
    db.commit()

    return Response(
        content=export_json,
        media_type="application/json",
        headers={"Content-Disposition": "attachment; filename=indiscreener-data-export.json"},
    )


@router.post("/deletion", dependencies=[Depends(verify_csrf)])
def request_account_deletion(
    db: Session = Depends(get_db), user: Account = Depends(get_current_user)
) -> dict[str, str]:
    now = datetime.now(UTC)
    deletion_request = AccountDeletionRequest(
        user_id=user.id, requested_at=now, status="pending"
    )
    db.add(deletion_request)
    db.commit()

    deletion.anonymize_and_delete_user_data(db, user)

    deletion_request.status = "complete"
    deletion_request.completed_at = datetime.now(UTC)
    db.commit()

    return {"message": "Account data has been deleted"}
