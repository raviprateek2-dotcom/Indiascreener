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

from sqlalchemy import (
    Boolean,
    CheckConstraint,
    DateTime,
    ForeignKey,
    Index,
    String,
    Text,
    UniqueConstraint,
    text,
)
from sqlalchemy.dialects.postgresql import JSONB, UUID
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base


class Account(Base):
    __tablename__ = "accounts"
    __table_args__ = (
        UniqueConstraint("oauth_provider", "oauth_subject", name="uq_account_oauth_identity"),
        {"schema": "users"},
    )

    id: Mapped[uuid_module.UUID] = mapped_column(
        UUID(as_uuid=True), primary_key=True, default=uuid_module.uuid4
    )
    email: Mapped[str] = mapped_column(String(320), nullable=False, unique=True)
    # Nullable: OAuth-only accounts (Google / Apple sign-in) never set a
    # password. A password login for such an account is rejected in the login
    # route (verify_password against a null hash fails), and these users reset
    # a password if they ever want one. See app/services/oauth.py.
    password_hash: Mapped[str | None] = mapped_column(String(255))
    # Social sign-in identity. provider is "google"/"apple"; subject is the
    # provider's stable, opaque user id (the OIDC `sub`). Unique together so
    # one provider identity maps to exactly one account.
    oauth_provider: Mapped[str | None] = mapped_column(String(16))
    oauth_subject: Mapped[str | None] = mapped_column(String(255))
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

    # Prompt 21 -- subscription tier. Resolved to an effective tier by
    # app/services/subscription.py::effective_tier (accounts for trial,
    # expiry, and grace period) -- never read this column directly to
    # decide access; always call effective_tier instead.
    subscription_tier: Mapped[str] = mapped_column(String(20), default="free")
    subscription_expires_at: Mapped[dt.datetime | None] = mapped_column(DateTime(timezone=True))
    trial_used_at: Mapped[dt.datetime | None] = mapped_column(DateTime(timezone=True))
    razorpay_customer_id: Mapped[str | None] = mapped_column(String(64))
    razorpay_subscription_id: Mapped[str | None] = mapped_column(String(64))

    # Prompt 20 remainder -- linked messaging destinations for alert
    # delivery. Telegram chat_id is the numeric id the bot learns when the
    # user starts a chat with it; whatsapp_phone is an E.164 number. NULL
    # means the channel isn't linked, so an alert with notify_telegram/
    # notify_whatsapp set still can't be delivered there (belt-and-braces
    # with the per-alert toggle).
    telegram_chat_id: Mapped[str | None] = mapped_column(String(32))
    whatsapp_phone: Mapped[str | None] = mapped_column(String(20))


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
    # user_id is filtered on by every watchlist read/write; indexed the
    # same way Notification.user_id already is (migration d1a2… ).
    __table_args__ = (
        Index("ix_watchlist_items_user", "user_id"),
        {"schema": "users"},
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[uuid_module.UUID] = mapped_column(
        ForeignKey("users.accounts.id"), nullable=False
    )
    symbol: Mapped[str] = mapped_column(ForeignKey("core.companies.symbol"), nullable=False)
    added_at: Mapped[dt.datetime] = mapped_column(DateTime(timezone=True), nullable=False)


class Alert(Base):
    """
    Prompt 20 -- `symbol` and `screen_id` are mutually exclusive, not
    both-optional: a metric/corporate_action/technical_signal/
    shareholding_change alert watches one company (`symbol`); a
    screener_trigger alert watches a saved screen's match set
    (`screen_id`) and has no single company. The CHECK constraint below
    enforces exactly one is set at the DB level, not just in
    app/services/alerts.py::create_alert -- a bad insert from anywhere
    else can't silently leave both or neither set.
    """

    __tablename__ = "alerts"
    __table_args__ = (
        CheckConstraint(
            "(symbol IS NOT NULL AND screen_id IS NULL) "
            "OR (symbol IS NULL AND screen_id IS NOT NULL)",
            name="ck_alerts_exactly_one_of_symbol_screen_id",
        ),
        # user_id is filtered on by every alert list/read, and the alert-
        # evaluation background job scans by it too.
        Index("ix_alerts_user", "user_id"),
        {"schema": "users"},
    )

    id: Mapped[uuid_module.UUID] = mapped_column(
        UUID(as_uuid=True), primary_key=True, default=uuid_module.uuid4
    )
    user_id: Mapped[uuid_module.UUID] = mapped_column(
        ForeignKey("users.accounts.id"), nullable=False
    )
    symbol: Mapped[str | None] = mapped_column(ForeignKey("core.companies.symbol"))
    # Prompt 20 -- screener_trigger alerts only. See the class docstring
    # for the exactly-one-of-symbol-or-screen_id invariant.
    screen_id: Mapped[uuid_module.UUID | None] = mapped_column(ForeignKey("users.screens.id"))
    condition_json: Mapped[dict] = mapped_column(JSONB, nullable=False)
    last_triggered_at: Mapped[dt.datetime | None] = mapped_column(DateTime(timezone=True))
    notify_email: Mapped[bool] = mapped_column(Boolean, default=False)
    # Prompt 20 -- web push (Prompt 20 Slice 4). Same "off by default,
    # user opts in" shape as notify_email. There is no notify_in_app:
    # in-app notifications are unconditional for every user (free,
    # zero-setup, can't create the kind of unwanted noise an
    # unrequested email/push could) -- see alerts.py::should_notify.
    notify_push: Mapped[bool] = mapped_column(Boolean, default=False)
    # Prompt 20 remainder -- messaging channels. Same "off by default,
    # user opts in" shape as notify_email/notify_push, and each also
    # requires the account to have linked the channel (telegram_chat_id /
    # whatsapp_phone on the Account) and the channel to be configured
    # server-side (see app/services/messaging.py). WhatsApp is a paid
    # channel and stays inert until funded.
    notify_telegram: Mapped[bool] = mapped_column(Boolean, default=False)
    notify_whatsapp: Mapped[bool] = mapped_column(Boolean, default=False)
    # What this alert last evaluated to, so the job can fire on the
    # *transition* into being met rather than on every run -- a condition
    # like "close < 1000" stays true for days, and re-notifying daily
    # would make alerts noise. NULL means never evaluated or not
    # evaluable; see app/services/alerts.py::state_key. Also doubles as
    # the ratcheted baseline value for shareholding_change conditions
    # (stringified float -- String(64) easily holds one).
    last_state_key: Mapped[str | None] = mapped_column(String(64))
    # Prompt 20 anti-spam -- exponential backoff for a condition that
    # keeps re-crossing "met" every few days (see alerts.py::should_notify
    # for the full cooldown-window math). Increments each time a fire is
    # suppressed by an active cooldown, resets to 0 the next time a fire
    # actually notifies. Capped in application code, not here.
    notify_backoff_level: Mapped[int] = mapped_column(default=0)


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
    # Partial index: /screens/mine and the alert screener-trigger picker
    # filter by user_id, and preset rows (is_preset=True) have user_id
    # NULL and are never looked up that way, so they're excluded.
    __table_args__ = (
        Index(
            "ix_screens_user",
            "user_id",
            postgresql_where=text("user_id IS NOT NULL"),
        ),
        {"schema": "users"},
    )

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
    # Prompt 20 -- the screener_trigger alert condition's match-set
    # baseline. The alert-evaluation job (alerts.diff_screen_matches)
    # both reads and advances this; the daily digest job
    # (alerts.preview_screen_diff) only reads it, deliberately, since
    # it runs earlier in the day and must not consume the diff before
    # the alert job gets to it -- see preview_screen_diff's own
    # docstring. Lives on Screen rather than on the Alert(s) watching
    # it: a screen's match set against the shared cached snapshot is a
    # property of the screen, not of who's watching it, so this is
    # computed once per screen per evaluation run even when many users
    # have an alert on the same public/preset screen, and it's
    # populated for the digest even for a screen with no alert attached
    # at all. NULL means never evaluated -- the first evaluation
    # establishes the baseline without reporting anything as "new" (see
    # alerts.py's screen-diff helper).
    last_match_symbols: Mapped[list[str] | None] = mapped_column(JSONB)
    last_evaluated_at: Mapped[dt.datetime | None] = mapped_column(DateTime(timezone=True))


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


class Notification(Base):
    """
    Prompt 20 -- the in-app notification centre. Unconditional for
    every user (no opt-in toggle, unlike notify_email/notify_push): see
    app/services/alerts.py's module docstring for why. Growth is
    currently unbounded -- no cleanup job prunes old rows -- same
    accepted pattern as AlertTrigger, which is also never pruned, only
    capped on read (see notifications.py's own list limit).
    """

    __tablename__ = "notifications"
    __table_args__ = (
        Index("ix_notifications_user_created", "user_id", "created_at"),
        {"schema": "users"},
    )

    id: Mapped[uuid_module.UUID] = mapped_column(
        UUID(as_uuid=True), primary_key=True, default=uuid_module.uuid4
    )
    user_id: Mapped[uuid_module.UUID] = mapped_column(
        ForeignKey("users.accounts.id"), nullable=False
    )
    title: Mapped[str] = mapped_column(String(255), nullable=False)
    body: Mapped[str] = mapped_column(Text, nullable=False)
    # Where clicking the notification should take the user -- e.g. an
    # alert's own page, the watchlist. Relative, not absolute: rendered
    # by the frontend, which owns its own base URL.
    link: Mapped[str | None] = mapped_column(String(255))
    kind: Mapped[str] = mapped_column(String(16), nullable=False)  # alert | digest | system
    related_alert_id: Mapped[uuid_module.UUID | None] = mapped_column(ForeignKey("users.alerts.id"))
    read_at: Mapped[dt.datetime | None] = mapped_column(DateTime(timezone=True))
    created_at: Mapped[dt.datetime] = mapped_column(DateTime(timezone=True), nullable=False)


class PushSubscription(Base):
    """
    Prompt 20 -- one row per browser installation subscribed to web
    push, not per user: `endpoint` is globally unique (a push endpoint
    URL is an identity the browser/push-service pair issues, not
    something a user owns) -- the same person on two devices has two
    rows. See app/services/push.py for the send path and the real
    gotchas (404-or-410 cleanup, payload size, secure-context
    requirement).
    """

    __tablename__ = "push_subscriptions"
    __table_args__ = {"schema": "users"}

    id: Mapped[uuid_module.UUID] = mapped_column(
        UUID(as_uuid=True), primary_key=True, default=uuid_module.uuid4
    )
    user_id: Mapped[uuid_module.UUID] = mapped_column(
        ForeignKey("users.accounts.id"), nullable=False
    )
    endpoint: Mapped[str] = mapped_column(Text, nullable=False, unique=True)
    p256dh_key: Mapped[str] = mapped_column(Text, nullable=False)
    auth_key: Mapped[str] = mapped_column(Text, nullable=False)
    user_agent: Mapped[str | None] = mapped_column(Text)
    created_at: Mapped[dt.datetime] = mapped_column(DateTime(timezone=True), nullable=False)
