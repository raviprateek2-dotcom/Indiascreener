"""
users: accounts and everything scoped to a user — watchlist, alerts,
screens, learning progress, DPDP export/deletion requests. UUID primary
keys throughout, per docs/BUILD_PLAN.md's convention for anything
user-facing/security-sensitive.

Every query against a *_items / alerts / screens table in application
code MUST filter by the authenticated user's id at the query level
(app/api/deps.py's get_current_user + explicit `.where(user_id == ...)`
on every query) — never rely on hiding rows in the UI. See
docs/BUILD_PLAN.md Prompt 2's verification step: this is tested by
attempting cross-user access directly, not just checking it's absent
from a page.
"""

from __future__ import annotations

import datetime as dt
import uuid as uuid_module

from sqlalchemy import Boolean, DateTime, ForeignKey, String, Text, UniqueConstraint
from sqlalchemy.dialects.postgresql import JSONB, UUID
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base


class Account(Base):
    __tablename__ = "accounts"
    __table_args__ = {"schema": "users"}

    id: Mapped[uuid_module.UUID] = mapped_column(
        UUID(as_uuid=True), primary_key=True, default=uuid_module.uuid4
    )
    email: Mapped[str] = mapped_column(String(320), nullable=False, unique=True)
    password_hash: Mapped[str] = mapped_column(String(255), nullable=False)
    created_at: Mapped[dt.datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)
    email_verified: Mapped[bool] = mapped_column(Boolean, default=False)
    is_admin: Mapped[bool] = mapped_column(Boolean, default=False)
    # DPDP Act consent — see app/services/export.py / deletion.py for the
    # export/deletion mechanisms this supports. Engineering scaffolding
    # only; not a substitute for legal review (docs/BUILD_PLAN.md, closing
    # section).
    consent_given_at: Mapped[dt.datetime | None] = mapped_column(DateTime(timezone=True))
    consent_version: Mapped[str | None] = mapped_column(String(16))
    # Prompt 17 Slice C -- public attribution for community screens.
    # Nullable, unset by default: there's no account-settings UI to
    # choose one yet (out of this slice's scope), and the API falls
    # back to "Anonymous" rather than ever showing the real email
    # publicly -- see migration 346dc8d5bda7's docstring.
    handle: Mapped[str | None] = mapped_column(String(64), unique=True)
    # Prompt 18c -- editable key-metrics header. NULL means "use the
    # platform default" (company_detail.DEFAULT_KEY_METRICS), never an
    # empty list by omission -- see app/services/key_metrics.py, which
    # is also the only place that validates/writes this column.
    key_metrics: Mapped[list[str] | None] = mapped_column(JSONB, nullable=True)


class RefreshToken(Base):
    __tablename__ = "refresh_tokens"
    __table_args__ = {"schema": "users"}

    id: Mapped[uuid_module.UUID] = mapped_column(
        UUID(as_uuid=True), primary_key=True, default=uuid_module.uuid4
    )
    user_id: Mapped[uuid_module.UUID] = mapped_column(
        ForeignKey("users.accounts.id"), nullable=False
    )
    # Never store the raw token — only its hash. See app/core/security.py.
    token_hash: Mapped[str] = mapped_column(String(255), nullable=False, unique=True)
    expires_at: Mapped[dt.datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    revoked_at: Mapped[dt.datetime | None] = mapped_column(DateTime(timezone=True))


class PasswordResetToken(Base):
    __tablename__ = "password_reset_tokens"
    __table_args__ = {"schema": "users"}

    id: Mapped[uuid_module.UUID] = mapped_column(
        UUID(as_uuid=True), primary_key=True, default=uuid_module.uuid4
    )
    user_id: Mapped[uuid_module.UUID] = mapped_column(
        ForeignKey("users.accounts.id"), nullable=False
    )
    token_hash: Mapped[str] = mapped_column(String(255), nullable=False, unique=True)
    expires_at: Mapped[dt.datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    used_at: Mapped[dt.datetime | None] = mapped_column(DateTime(timezone=True))


class WatchlistItem(Base):
    __tablename__ = "watchlist_items"
    __table_args__ = {"schema": "users"}

    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[uuid_module.UUID] = mapped_column(
        ForeignKey("users.accounts.id"), nullable=False
    )
    symbol: Mapped[str] = mapped_column(ForeignKey("core.companies.symbol"), nullable=False)
    added_at: Mapped[dt.datetime] = mapped_column(DateTime(timezone=True), nullable=False)


class Alert(Base):
    __tablename__ = "alerts"
    __table_args__ = {"schema": "users"}

    id: Mapped[uuid_module.UUID] = mapped_column(
        UUID(as_uuid=True), primary_key=True, default=uuid_module.uuid4
    )
    user_id: Mapped[uuid_module.UUID] = mapped_column(
        ForeignKey("users.accounts.id"), nullable=False
    )
    symbol: Mapped[str] = mapped_column(ForeignKey("core.companies.symbol"), nullable=False)
    condition_json: Mapped[dict] = mapped_column(JSONB, nullable=False)
    last_triggered_at: Mapped[dt.datetime | None] = mapped_column(DateTime(timezone=True))
    notify_email: Mapped[bool] = mapped_column(Boolean, default=False)
    # What this alert last evaluated to, so the job can fire on the
    # *transition* into being met rather than on every run -- a condition
    # like "close < 1000" stays true for days, and re-notifying daily
    # would make alerts noise. NULL means never evaluated or not
    # evaluable; see app/services/alerts.py::state_key.
    last_state_key: Mapped[str | None] = mapped_column(String(64))


class AlertTrigger(Base):
    __tablename__ = "alert_triggers"
    __table_args__ = {"schema": "users"}

    id: Mapped[int] = mapped_column(primary_key=True)
    alert_id: Mapped[uuid_module.UUID] = mapped_column(
        ForeignKey("users.alerts.id"), nullable=False
    )
    triggered_at: Mapped[dt.datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    snapshot_value: Mapped[str | None] = mapped_column(String(255))


class Screen(Base):
    __tablename__ = "screens"
    __table_args__ = {"schema": "users"}

    id: Mapped[uuid_module.UUID] = mapped_column(
        UUID(as_uuid=True), primary_key=True, default=uuid_module.uuid4
    )
    # Nullable: preset screens (is_preset=True) belong to no user.
    user_id: Mapped[uuid_module.UUID | None] = mapped_column(ForeignKey("users.accounts.id"))
    name: Mapped[str] = mapped_column(String(128), nullable=False)
    type: Mapped[str] = mapped_column(String(16), nullable=False)  # fundamental | technical
    query_json: Mapped[dict] = mapped_column(JSONB, nullable=False)
    is_preset: Mapped[bool] = mapped_column(Boolean, default=False)
    share_slug: Mapped[str | None] = mapped_column(String(32), unique=True)
    # Prompt 17 Slice C -- community screens. is_public defaults False:
    # a screen is private (reachable only via its own share_slug, if
    # any) until its owner explicitly publishes it to the discovery
    # feed. usage_count increments on each real run via the feed/share
    # link, backing "sortable by popularity." cloned_from_id is how
    # clone-immutability is guaranteed: cloning always INSERTs a new
    # row with this set, never UPDATEs the original.
    is_public: Mapped[bool] = mapped_column(Boolean, default=False)
    description: Mapped[str | None] = mapped_column(Text)
    usage_count: Mapped[int] = mapped_column(default=0)
    cloned_from_id: Mapped[uuid_module.UUID | None] = mapped_column(ForeignKey("users.screens.id"))
    # Python-side default, not just the migration's server_default:
    # SQLAlchemy's ORM sends an explicit NULL for any mapped column an
    # INSERT doesn't set on the Python object, regardless of a DB-side
    # server_default existing -- confirmed the hard way, seeding the
    # Slice D presets hit a real NotNullViolation because
    # scripts/seed_presets.py (written before these columns existed)
    # never sets them. default= here means every ORM-created Screen
    # gets a real value with no caller changes needed, not just the
    # ones that happen to set it explicitly (see community.py).
    created_at: Mapped[dt.datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=lambda: dt.datetime.now(dt.UTC)
    )
    updated_at: Mapped[dt.datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=lambda: dt.datetime.now(dt.UTC)
    )


class ScreenReport(Base):
    """The report mechanism Slice C's own plan text requires alongside
    admin takedown for public screens as user-generated content on a
    SEBI-adjacent platform. Takedown itself reuses the existing admin
    account-action pattern (app/services/admin.py) rather than a new
    mechanism -- an admin sets is_public=False on the reported screen,
    same shape as set_account_active."""

    __tablename__ = "screen_reports"
    __table_args__ = {"schema": "users"}

    id: Mapped[int] = mapped_column(primary_key=True)
    screen_id: Mapped[uuid_module.UUID] = mapped_column(
        ForeignKey("users.screens.id"), nullable=False
    )
    # Nullable: an unauthenticated visitor can report too -- reporting
    # abuse shouldn't require an account.
    reporter_user_id: Mapped[uuid_module.UUID | None] = mapped_column(
        ForeignKey("users.accounts.id")
    )
    reason: Mapped[str] = mapped_column(Text, nullable=False)
    created_at: Mapped[dt.datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    status: Mapped[str] = mapped_column(
        String(16), default="pending"
    )  # pending | reviewed | dismissed


class LearningProgress(Base):
    __tablename__ = "learning_progress"
    # A unique constraint, not just an index: this table records *whether*
    # a slug has been viewed, not a view log. Without it every view would
    # insert a fresh row, making "terms you've viewed" an unbounded,
    # ever-slower DISTINCT over an append-only log -- and quietly inviting
    # the kind of view-counting the Learning layer is required not to do
    # (BUILD_PLAN's no-gamification rule; see app/services/learning.py).
    # Added in migration 9326d4468538, on an empty table (nothing wrote to
    # this table before Prompt 8's Learning backend), so no dedup pass was
    # needed ahead of it.
    __table_args__ = (
        UniqueConstraint("user_id", "term_or_article_slug", name="uq_learning_progress_user_slug"),
        {"schema": "users"},
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[uuid_module.UUID] = mapped_column(
        ForeignKey("users.accounts.id"), nullable=False
    )
    term_or_article_slug: Mapped[str] = mapped_column(String(255), nullable=False)
    viewed_at: Mapped[dt.datetime] = mapped_column(DateTime(timezone=True), nullable=False)


class DataExportRequest(Base):
    __tablename__ = "data_export_requests"
    __table_args__ = {"schema": "users"}

    id: Mapped[uuid_module.UUID] = mapped_column(
        UUID(as_uuid=True), primary_key=True, default=uuid_module.uuid4
    )
    user_id: Mapped[uuid_module.UUID] = mapped_column(
        ForeignKey("users.accounts.id"), nullable=False
    )
    requested_at: Mapped[dt.datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    status: Mapped[str] = mapped_column(String(16), nullable=False)  # pending|complete|failed
    completed_at: Mapped[dt.datetime | None] = mapped_column(DateTime(timezone=True))
    export_file_ref: Mapped[str | None] = mapped_column(Text)


class AccountDeletionRequest(Base):
    __tablename__ = "account_deletion_requests"
    __table_args__ = {"schema": "users"}

    id: Mapped[uuid_module.UUID] = mapped_column(
        UUID(as_uuid=True), primary_key=True, default=uuid_module.uuid4
    )
    user_id: Mapped[uuid_module.UUID] = mapped_column(
        ForeignKey("users.accounts.id"), nullable=False
    )
    requested_at: Mapped[dt.datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    status: Mapped[str] = mapped_column(String(16), nullable=False)  # pending|complete|failed
    completed_at: Mapped[dt.datetime | None] = mapped_column(DateTime(timezone=True))
