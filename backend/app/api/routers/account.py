"""DPDP data export and account deletion endpoints — see app/services/export.py and deletion.py."""

from __future__ import annotations

from datetime import UTC, datetime

from fastapi import APIRouter, Depends, HTTPException, Response, status
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app.api.deps import get_current_user, get_db, require_tier, verify_csrf
from app.models.users import Account, AccountDeletionRequest, DataExportRequest
from app.services import deletion, export, messaging
from app.services.company_detail import DEFAULT_KEY_METRICS
from app.services.handle import HandleTakenError, InvalidHandleError, set_handle
from app.services.key_metrics import InvalidKeyMetricsError, resolve_key_metrics, set_key_metrics
from app.services.screener.metrics import METRICS

router = APIRouter(prefix="/account", tags=["account"])


class KeyMetricsUpdate(BaseModel):
    metrics: list[str]


class HandleUpdate(BaseModel):
    handle: str | None


class MessagingChannelsUpdate(BaseModel):
    # Each field is tri-state: omitted -> leave unchanged; None/"" -> unlink;
    # a value -> link (validated by app/services/messaging.py).
    telegram_chat_id: str | None = None
    whatsapp_phone: str | None = None
    clear_telegram: bool = False
    clear_whatsapp: bool = False


@router.get("/key-metrics")
def get_key_metrics_preference(user: Account = Depends(get_current_user)) -> dict:
    """Prompt 18c -- the caller's current selection plus the full
    registry it's a picker over (name, display label, unit, category),
    so the frontend never hardcodes a second copy of the metric list."""
    return {
        "selected": resolve_key_metrics(user, DEFAULT_KEY_METRICS),
        "is_default": user.key_metrics is None,
        "default": DEFAULT_KEY_METRICS,
        "available": [
            {
                "metric": key,
                "display_name": m.display_name,
                "unit": m.unit,
                "category": m.category.value,
            }
            for key, m in METRICS.items()
        ],
    }


@router.put("/key-metrics", dependencies=[Depends(verify_csrf), Depends(require_tier("pro"))])
def put_key_metrics_preference(
    body: KeyMetricsUpdate,
    db: Session = Depends(get_db),
    user: Account = Depends(get_current_user),
) -> dict:
    """Persists per-user, across sessions and devices (BUILD_PLAN_V2
    18c) -- a DB column on Account, not browser storage. Pro-only:
    Prompt 21 gates this behind the Pro tier."""
    try:
        selected = set_key_metrics(user, body.metrics)
    except InvalidKeyMetricsError as exc:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, str(exc)) from exc
    db.commit()
    return {"selected": selected, "is_default": False}


@router.delete("/key-metrics", dependencies=[Depends(verify_csrf)])
def reset_key_metrics_preference(
    db: Session = Depends(get_db), user: Account = Depends(get_current_user)
) -> dict:
    """Clears a stored preference back to NULL -- "use the platform
    default" -- rather than writing DEFAULT_KEY_METRICS explicitly,
    which would freeze today's default onto the account even if the
    platform default changes later."""
    user.key_metrics = None
    db.commit()
    return {"selected": DEFAULT_KEY_METRICS, "is_default": True}


@router.put("/handle", dependencies=[Depends(verify_csrf)])
def update_handle(
    body: HandleUpdate,
    db: Session = Depends(get_db),
    user: Account = Depends(get_current_user),
) -> dict:
    """Public attribution for community screens (Prompt 17 Slice C's
    deferred piece -- see app/services/handle.py). None or an empty
    string clears it back to unset."""
    try:
        handle = set_handle(db, user, body.handle)
    except InvalidHandleError as exc:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, str(exc)) from exc
    except HandleTakenError as exc:
        raise HTTPException(status.HTTP_409_CONFLICT, str(exc)) from exc
    db.commit()
    return {"handle": handle}


def _messaging_channels_state(user: Account) -> dict:
    """Linked state + whether each channel is actually deliverable
    server-side. `configured` reflects the deployment's credentials (a
    linked account still can't receive anything until the channel is
    configured); WhatsApp is a paid channel that ships unconfigured."""
    return {
        "telegram": {
            "linked": user.telegram_chat_id is not None,
            "configured": messaging.telegram_is_configured(),
        },
        "whatsapp": {
            "linked": user.whatsapp_phone is not None,
            "configured": messaging.whatsapp_is_configured(),
        },
    }


@router.get("/messaging-channels")
def get_messaging_channels(user: Account = Depends(get_current_user)) -> dict:
    """Prompt 20 remainder — which alert messaging channels this account
    has linked, and whether the platform can currently deliver to them."""
    return _messaging_channels_state(user)


@router.put("/messaging-channels", dependencies=[Depends(verify_csrf)])
def update_messaging_channels(
    body: MessagingChannelsUpdate,
    db: Session = Depends(get_db),
    user: Account = Depends(get_current_user),
) -> dict:
    """Link or unlink Telegram / WhatsApp for alert delivery. Per-user and
    self-scoped: only ever mutates the caller's own account (Rule 7)."""
    try:
        if body.clear_telegram:
            user.telegram_chat_id = None
        elif body.telegram_chat_id:
            user.telegram_chat_id = messaging.normalize_telegram_chat_id(body.telegram_chat_id)

        if body.clear_whatsapp:
            user.whatsapp_phone = None
        elif body.whatsapp_phone:
            user.whatsapp_phone = messaging.normalize_whatsapp_phone(body.whatsapp_phone)
    except messaging.InvalidChannelTarget as exc:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, str(exc)) from exc

    db.commit()
    return _messaging_channels_state(user)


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
    deletion_request = AccountDeletionRequest(user_id=user.id, requested_at=now, status="pending")
    db.add(deletion_request)
    db.commit()

    deletion.anonymize_and_delete_user_data(db, user)

    deletion_request.status = "complete"
    deletion_request.completed_at = datetime.now(UTC)
    db.commit()

    return {"message": "Account data has been deleted"}
