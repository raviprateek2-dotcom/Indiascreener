-- F63: atomically persist the exact intended email with its in-app notification.
-- Historical notifications intentionally receive no inferred receipt or send request.
CREATE TABLE IF NOT EXISTS public.digest_email_outbox (
  notification_id INTEGER PRIMARY KEY REFERENCES public.user_notifications(id) ON DELETE CASCADE,
  idempotency_key TEXT NOT NULL UNIQUE,
  scheduled_at TIMESTAMPTZ NOT NULL,
  recipient TEXT NOT NULL,
  sender TEXT NOT NULL,
  subject TEXT NOT NULL,
  html TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING','IN_FLIGHT','RETRYABLE','ACCEPTED','EXPIRED','CANCELLED')),
  attempts INTEGER NOT NULL DEFAULT 0 CHECK (attempts BETWEEN 0 AND 3),
  claimed_at TIMESTAMPTZ,
  accepted_at TIMESTAMPTZ,
  provider_receipt_id TEXT,
  CHECK ((status = 'ACCEPTED' AND accepted_at IS NOT NULL AND provider_receipt_id IS NOT NULL)
      OR (status <> 'ACCEPTED' AND accepted_at IS NULL AND provider_receipt_id IS NULL)),
  CHECK (provider_receipt_id IS NULL OR length(btrim(provider_receipt_id)) > 0),
  CHECK ((attempts > 0) = (claimed_at IS NOT NULL))
);
-- Existing scoped runtime users may have been provisioned before this migration.
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'indiscreener_app') THEN
    GRANT SELECT, INSERT, UPDATE, DELETE ON public.digest_email_outbox TO indiscreener_app;
  END IF;
END $$;
