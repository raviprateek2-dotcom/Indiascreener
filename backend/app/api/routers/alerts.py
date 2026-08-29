"""
Alerts API -- BUILD_PLAN.md Prompt 7.

Every route here is authenticated and every query is scoped to the
authenticated user *in the service layer*, not here. That split is
deliberate: if isolation lived in the router, a second caller (the
evaluation job, an export, a future admin view) could reach the same data
without it. `app/services/alerts.py` takes `user_id` on every function
and applies it inside the query, so the boundary travels with the data
access rather than with the HTTP layer.

The router's own job is narrow: authenticate, verify CSRF on mutations,
and translate service errors into status codes. Note that
"doesn't exist" and "isn't yours" both produce 404 -- the service returns
the same answer for both, and preserving that here is what stops the
endpoints being used to enumerate which alert ids are real.
"""

from __future__ import annotations

import uuid as uuid_module

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.api.deps import get_current_user, get_db, verify_csrf
from app.core.disclaimers import SCREENING_DISCLAIMER
from app.models.users import Account
from app.services import alerts as alerts_service

router = APIRouter(prefix="/alerts", tags=["alerts"])


class CreateAlertRequest(BaseModel):
    # None for a screener_trigger condition (which carries its own
    # screen_id inside `condition` instead) -- required for every other
    # condition type. alerts_service.create_alert enforces which.
    symbol: str | None = Field(default=None, min_length=1, max_length=32)
    # Deliberately `dict`, validated by alerts_service.parse_condition
    # rather than by a discriminated union here. One whitelist, in one
    # place: a second Pydantic shape at the edge could drift from the one
    # the evaluator actually uses, and the evaluator's is the one that
    # decides whether an alert fires.
    condition: dict
    notify_email: bool = False
    notify_push: bool = False
    notify_telegram: bool = False
    notify_whatsapp: bool = False


@router.get("")
def list_alerts(db: Session = Depends(get_db), user: Account = Depends(get_current_user)) -> dict:
    return {
        "alerts": alerts_service.list_alerts(db, user.id),
        # Rule 4: an alert is a signal about a security, so it carries
        # the same qualification as a screening result.
        "disclaimer": SCREENING_DISCLAIMER,
    }


@router.post("", status_code=201, dependencies=[Depends(verify_csrf)])
def create_alert(
    body: CreateAlertRequest,
    db: Session = Depends(get_db),
    user: Account = Depends(get_current_user),
) -> dict:
    try:
        alert = alerts_service.create_alert(
            db,
            user.id,
            body.condition,
            symbol=body.symbol,
            notify_email=body.notify_email,
            notify_push=body.notify_push,
            notify_telegram=body.notify_telegram,
            notify_whatsapp=body.notify_whatsapp,
            account=user,
        )
    except alerts_service.InvalidConditionError as exc:
        # 422, not 400: the request was well-formed JSON that failed
        # validation, which is what the rest of the API returns for the
        # same situation.
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, str(exc)) from exc
    except (alerts_service.UnknownSymbolError, alerts_service.UnknownScreenError) as exc:
        raise HTTPException(status.HTTP_404_NOT_FOUND, str(exc)) from exc
    except alerts_service.AlertLimitError as exc:
        raise HTTPException(status.HTTP_409_CONFLICT, str(exc)) from exc

    return {"alert": alert, "disclaimer": SCREENING_DISCLAIMER}


@router.get("/{alert_id}/triggers")
def list_trigger_history(
    alert_id: uuid_module.UUID,
    db: Session = Depends(get_db),
    user: Account = Depends(get_current_user),
) -> dict:
    """
    Retained trigger history, newest first -- BUILD_PLAN asks for history,
    not just `last_triggered_at`.

    None from the service means "not yours or not real", and both become
    the same 404 with the same body.
    """
    history = alerts_service.list_trigger_history(db, user.id, alert_id)
    if history is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Alert not found")
    return {
        "alert_id": str(alert_id),
        "triggers": history,
        "disclaimer": SCREENING_DISCLAIMER,
    }


@router.delete(
    "/{alert_id}", status_code=204, response_model=None, dependencies=[Depends(verify_csrf)]
)
def delete_alert(
    alert_id: uuid_module.UUID,
    db: Session = Depends(get_db),
    user: Account = Depends(get_current_user),
) -> None:
    if not alerts_service.delete_alert(db, user.id, alert_id):
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Alert not found")
