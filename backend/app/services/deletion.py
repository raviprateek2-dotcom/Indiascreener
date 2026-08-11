"""
DPDP Act account deletion: genuinely removes or anonymizes personal data
across every table that references user_id — not a soft-deactivate that
leaves everything else intact. Runs synchronously (see export.py's
docstring for why).

The `accounts` row itself is anonymized rather than hard-deleted: several
tables (data_export_requests, account_deletion_requests) have a NOT NULL
foreign key to it, and account_deletion_requests specifically is the
audit record proving this deletion happened — deleting the account row
outright would either violate that FK or destroy the deletion's own
paper trail. Anonymizing satisfies the DPDP requirement (the plan
explicitly allows "removes or anonymizes") without that contradiction.
"""

from __future__ import annotations

import uuid
from datetime import UTC, datetime

from sqlalchemy import delete
from sqlalchemy.orm import Session

from app.core.security import hash_password
from app.models.portfolio import Transaction
from app.models.users import (
    Account,
    Alert,
    AlertTrigger,
    LearningProgress,
    Notification,
    PasswordResetToken,
    PushSubscription,
    RefreshToken,
    Screen,
    ScreenReport,
    WatchlistItem,
)


def anonymize_and_delete_user_data(db: Session, account: Account) -> None:
    user_id = account.id

    alert_ids = [row.id for row in db.query(Alert.id).filter(Alert.user_id == user_id).all()]
    if alert_ids:
        db.execute(delete(AlertTrigger).where(AlertTrigger.alert_id.in_(alert_ids)))

    db.execute(delete(WatchlistItem).where(WatchlistItem.user_id == user_id))
    db.execute(delete(Alert).where(Alert.user_id == user_id))
    db.execute(delete(LearningProgress).where(LearningProgress.user_id == user_id))
    db.execute(delete(Transaction).where(Transaction.user_id == user_id))
    db.execute(delete(RefreshToken).where(RefreshToken.user_id == user_id))
    db.execute(delete(PasswordResetToken).where(PasswordResetToken.user_id == user_id))
    # Prompt 20 added these two tables and this function was never
    # retrofitted -- a real gap found while building the self-service
    # DPDP UI: without these, "delete my account" left a user's in-app
    # notifications and push-subscription rows (including push
    # encryption keys) in the database forever.
    db.execute(delete(Notification).where(Notification.user_id == user_id))
    db.execute(delete(PushSubscription).where(PushSubscription.user_id == user_id))
    # Only the user's own screens — preset screens have user_id IS NULL
    # and belong to no one, so this filter can never touch them.
    #
    # ScreenReport.screen_id is NOT NULL, so a report ever filed against
    # one of this user's screens blocks deleting that Screen row outright
    # (screen_reports_screen_id_fkey) -- confirmed for real: deleting a
    # test account whose screen had been reported failed with exactly
    # this FK violation. Once the reported screen itself is gone, the
    # report has nothing left to review, so its own row goes with it --
    # same "delete the child before the parent" shape as AlertTrigger
    # above. reporter_user_id is left untouched even for a report this
    # user filed against someone else's screen: it's nullable, and this
    # function anonymizes the account row rather than deleting it, so
    # that reference stays valid either way.
    own_screen_ids = [row.id for row in db.query(Screen.id).filter(Screen.user_id == user_id).all()]
    if own_screen_ids:
        db.execute(delete(ScreenReport).where(ScreenReport.screen_id.in_(own_screen_ids)))
    db.execute(delete(Screen).where(Screen.user_id == user_id))

    account.email = f"deleted-{uuid.uuid4()}@deleted.indiscreener.invalid"
    account.password_hash = hash_password(uuid.uuid4().hex + uuid.uuid4().hex)
    account.is_active = False
    account.email_verified = False
    account.consent_given_at = None
    account.consent_version = None
    account.is_admin = False

    db.add(account)
    db.commit()


def now_utc() -> datetime:
    return datetime.now(UTC)
