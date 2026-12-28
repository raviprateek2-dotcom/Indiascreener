-- F88: owner-run, additive DDL formerly executed by application requests.
-- Apply using the database owner before deploying the restricted runtime.
-- Keep this migration idempotent for previously lazily created installations.
ALTER TABLE public.watchlist_items
  ADD COLUMN IF NOT EXISTS qty NUMERIC,
  ADD COLUMN IF NOT EXISTS avg_price NUMERIC,
  ADD COLUMN IF NOT EXISTS source_broker TEXT;

CREATE TABLE IF NOT EXISTS public.digest_subscribers (
  id SERIAL PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.user_notifications (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  href TEXT,
  dedup_key VARCHAR(160),
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
ALTER TABLE public.user_notifications ADD COLUMN IF NOT EXISTS dedup_key VARCHAR(160);
CREATE UNIQUE INDEX IF NOT EXISTS idx_user_notifications_dedup
  ON public.user_notifications(user_id, dedup_key) WHERE dedup_key IS NOT NULL;

CREATE TABLE IF NOT EXISTS public.user_api_keys (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  label TEXT NOT NULL,
  key_prefix TEXT NOT NULL,
  key_hash TEXT NOT NULL UNIQUE,
  last_used_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.user_preferences (
  user_id INTEGER PRIMARY KEY REFERENCES public.users(id) ON DELETE CASCADE,
  audience_mode TEXT NOT NULL DEFAULT 'mature_investor',
  default_capital_inr NUMERIC NOT NULL DEFAULT 500000,
  risk_per_trade_pct NUMERIC NOT NULL DEFAULT 1.0,
  max_position_pct NUMERIC NOT NULL DEFAULT 5.0,
  exit_rules JSONB NOT NULL DEFAULT '{"maxPe":60,"minRoe":5,"maxWeightPct":10,"alertDigest":true}'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.mcp_oauth_links (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  issuer TEXT NOT NULL,
  subject TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  revoked_at TIMESTAMPTZ,
  UNIQUE (issuer, subject)
);

CREATE TABLE IF NOT EXISTS public.forum_reply_votes (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  reply_id INTEGER NOT NULL REFERENCES public.forum_replies(id) ON DELETE CASCADE,
  UNIQUE (user_id, reply_id)
);

CREATE TABLE IF NOT EXISTS public.background_jobs (
  id VARCHAR(100) PRIMARY KEY,
  type VARCHAR(50) NOT NULL,
  payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  attempts INT NOT NULL DEFAULT 0,
  max_attempts INT NOT NULL DEFAULT 3,
  status VARCHAR(20) NOT NULL,
  error TEXT,
  created_at BIGINT NOT NULL,
  updated_at BIGINT NOT NULL
);

-- A narrowly scoped maintenance capability works on PostgreSQL 16 (CI)
-- as well as later versions. No arbitrary SQL, identifiers or arguments.
-- The owner is retained; only a separately granted maintenance role may call it.
CREATE OR REPLACE FUNCTION public.refresh_company_ttm_ratios()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, pg_temp
AS $refresh$
BEGIN
  REFRESH MATERIALIZED VIEW CONCURRENTLY public.mv_company_ttm_ratios;
END;
$refresh$;
REVOKE ALL ON FUNCTION public.refresh_company_ttm_ratios() FROM PUBLIC;
