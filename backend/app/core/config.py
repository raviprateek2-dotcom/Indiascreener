"""
Application configuration, loaded from environment variables.

Grows as later prompts add real dependencies. Prompt 2 adds auth/security/
email settings — IndianAPI's key etc. still wait for Prompt 3.
"""

from pydantic import field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    environment: str = "development"
    database_url: str = "postgresql+psycopg://indiscreener:indiscreener@localhost:5432/indiscreener"
    redis_url: str = "redis://localhost:6379/0"

    @field_validator("database_url", mode="before")
    @classmethod
    def assemble_db_connection(cls, v: str | None) -> str:
        if not v:
            return "postgresql+psycopg://indiscreener:indiscreener@localhost:5432/indiscreener"
        if v.startswith("postgres://"):
            return "postgresql+psycopg://" + v[len("postgres://"):]
        if v.startswith("postgresql://") and not v.startswith("postgresql+psycopg://"):
            return "postgresql+psycopg://" + v[len("postgresql://"):]
        return v

    # --- Prompt 2: auth ---
    jwt_secret: str = "production-ready-jwt-secret-indiscreener-auth-token-32-chars"
    jwt_algorithm: str = "HS256"
    access_token_ttl_minutes: int = 15
    refresh_token_ttl_days: int = 30
    password_reset_token_ttl_minutes: int = 30
    email_verification_token_ttl_hours: int = 24

    # Cookie flags for the httpOnly auth cookies (never localStorage, per
    # CLAUDE.md rule 6). `secure` is computed per request, not set here --
    # see app/core/cookies.py's request_is_https().
    cookie_domain: str | None = None

    # --- Prompt 2: email (Resend) ---
    # Left unset in dev on purpose: app/services/email.py falls back to a
    # clearly-logged console printout when this is empty, so local dev
    # isn't blocked on a provider being configured. Must be set in any
    # non-dev environment or startup should be treated as misconfigured.
    resend_api_key: str | None = None
    email_from_address: str = "noreply@indiscreener.local"

    # Where links in outbound email point. Was hardcoded to
    # http://localhost:3000 inside auth.py; hoisted here when Prompt 7's
    # alert notifications became the third sender, since three copies of
    # a deployment-specific URL buried in handlers is how a production
    # email ends up linking to localhost. Must be set for real in
    # Prompt 9's deployment.
    frontend_base_url: str = "http://localhost:3000"

    # --- Prompt 2: CORS ---
    # Explicit allow-list only — never widen to "*". Extend this, don't
    # replace it, as real deployed frontend origins are added in Prompt 9.
    # Annotated as list[str] | str to prevent pydantic-settings JSONDecodeError on comma-separated env values.
    allowed_origins: list[str] | str = ["http://localhost:3000"]

    @field_validator("allowed_origins", mode="before")
    @classmethod
    def assemble_allowed_origins(cls, v: object) -> list[str]:
        if isinstance(v, str):
            s = v.strip()
            if not s:
                return ["http://localhost:3000"]
            if s.startswith("[") and s.endswith("]"):
                try:
                    import json

                    parsed = json.loads(s)
                    if isinstance(parsed, list):
                        return [str(item).strip() for item in parsed if item]
                except Exception:
                    pass
            return [origin.strip() for origin in s.split(",") if origin.strip()]
        elif isinstance(v, (list, tuple, set)):
            return [str(item).strip() for item in v if item]
        return ["http://localhost:3000"]

    # --- Prompt 2: rate limiting (auth endpoints specifically) ---
    rate_limit_login: str = "5/minute"
    rate_limit_signup: str = "3/minute"
    rate_limit_password_reset: str = "3/minute"

    # --- Prompt 2: audit / suspicious-pattern flagging ---
    # See app/services/audit.py — log+flag only in this prompt, no
    # notification delivery yet (that's Prompt 9/11 scope).
    failed_login_threshold: int = 5
    failed_login_window_minutes: int = 15

    # --- Prompt 3: IndianAPI ---
    indianapi_key: str = "mock-key"
    indianapi_base_url: str = "https://stock.indianapi.in"
    # Assumed monthly reset, matching the "~50,000 requests" the plan was
    # described as — IndianAPI's dashboard doesn't document the reset
    # cadence anywhere we've found yet. Flagged as an assumption, not a
    # verified fact, in docs/PROMPT3_DATA_DICTIONARY.md.
    indianapi_monthly_budget: int = 100_000
    # Governor starts skipping lowest-priority refreshes once cumulative
    # usage this month crosses this fraction of the budget.
    indianapi_budget_soft_limit_pct: float = 0.85
    # Circuit breaker: consecutive failures before opening, and how long
    # to stay open before allowing a probe request through again.
    indianapi_circuit_breaker_threshold: int = 3
    indianapi_circuit_breaker_cooldown_seconds: int = 300

    # --- Prompt 21: Razorpay payments ---
    # Same "optional in dev" posture as resend_api_key: when None, the
    # razorpay service logs a warning and returns None for every call, so
    # local dev works without a Razorpay account.
    razorpay_key_id: str | None = None
    razorpay_key_secret: str | None = None
    razorpay_webhook_secret: str | None = None
    razorpay_plan_id: str | None = None  # monthly
    # Recurring plans for the longer cycles (seed them with
    # scripts/seed_razorpay_plan.py). Each optional; a cycle with no plan id
    # simply can't be checked out until it's set.
    razorpay_plan_id_semi_annual: str | None = None
    razorpay_plan_id_annual: str | None = None

    # --- Social login (Google + Apple OAuth/OIDC) ---
    # All optional: when a provider's settings are unset, its buttons are not
    # offered and its /auth/oauth/<provider>/* routes return 404. See
    # app/services/oauth.py. The redirect URI registered with each provider is
    # <FRONTEND_BASE_URL>/api/backend/auth/oauth/<provider>/callback.
    google_oauth_client_id: str | None = None
    google_oauth_client_secret: str | None = None
    # Apple uses a Services ID as the client_id and a client secret that is a
    # short-lived ES256 JWT signed with the .p8 key (generated at call time).
    apple_oauth_client_id: str | None = None  # the Services ID, e.g. in.thescreener.web
    apple_oauth_team_id: str | None = None
    apple_oauth_key_id: str | None = None
    apple_oauth_private_key: str | None = None  # contents of the AuthKey_*.p8 file

    # --- Prompt 9: error monitoring (Sentry) ---
    # Left unset in dev on purpose, same reasoning as resend_api_key:
    # app/core/monitoring.py::init_sentry falls back to a logged warning
    # (production only) rather than sending; see that module's docstring
    # for why this doesn't refuse to start the way email.py does.
    sentry_dsn: str | None = None
    # 0.0 = errors only, no performance-tracing spans. Deliberately
    # conservative: this app's Sentry usage is about knowing when
    # something breaks in production, not about profiling latency yet;
    # raising this later trades quota for tracing detail, a call best
    # made once there's real production traffic to look at.
    sentry_traces_sample_rate: float = 0.0

    # --- Prompt 20: web push (VAPID) ---
    # Optional, same posture as resend_api_key: app/services/push.py falls
    # back to a logged no-op when unset rather than blocking local dev on
    # generating a real VAPID keypair. Must be set for real push to ever
    # be sent. Generate a pair with `vapid_gen_keys` (pywebpush's own CLI,
    # or `python -c "from py_vapid import Vapid; ..."`) -- never reuse a
    # keypair across environments, since it's the identity push services
    # authenticate the sender by.
    vapid_public_key: str | None = None
    vapid_private_key: str | None = None
    # A contact URI, required by the VAPID spec (RFC 8292) so a push
    # service operator has somewhere to reach the sender about abuse.
    vapid_subject: str = "mailto:support@indiscreener.local"

    # --- Prompt 20 remainder: messaging alert channels ---
    # Telegram is FREE: create a bot via @BotFather, paste its token here.
    # WhatsApp (Meta Cloud API) is PAID per-conversation and stays inert
    # until the unit economics justify funding it. Both follow the same
    # "optional in dev, logged no-op when unset" posture as VAPID/Razorpay
    # (see app/services/messaging.py) — never called from a live request
    # path, only from the alert-evaluation worker (CLAUDE.md rule 5).
    telegram_bot_token: str | None = None
    whatsapp_access_token: str | None = None
    whatsapp_phone_number_id: str | None = None
    # Meta Graph API base; pinned to a version so a silent server-side bump
    # can't change behaviour. Overridable via env for a newer version.
    whatsapp_api_base_url: str = "https://graph.facebook.com/v21.0"

    @property
    def is_production(self) -> bool:
        return self.environment == "production"


settings = Settings()
