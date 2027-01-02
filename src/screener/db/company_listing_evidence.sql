-- F06: identity-bound, owner-reviewed listing evidence; do not infer listing
-- age from the first imported price bar. No historical data is backfilled.
CREATE TABLE IF NOT EXISTS public.company_listing_evidence (
  company_id INT PRIMARY KEY REFERENCES public.companies(id) ON DELETE CASCADE,
  isin VARCHAR(20) NOT NULL,
  listing_date DATE NOT NULL,
  exchange VARCHAR(3) NOT NULL CHECK (exchange IN ('NSE', 'BSE')),
  source_url TEXT NOT NULL CHECK (source_url ~ '^https://'),
  source_sha256 TEXT NOT NULL CHECK (source_sha256 ~ '^[0-9a-f]{64}$'),
  reviewed_by TEXT NOT NULL CHECK (length(trim(reviewed_by)) > 0),
  reviewed_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CHECK (listing_date <= reviewed_at::date)
);
-- Existing owner default privileges may grant DML to the API role; verified
-- listing evidence must remain owner-maintained, with runtime read-only access.
DO $listing_acl$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'indiscreener_app') THEN
    REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON public.company_listing_evidence FROM indiscreener_app;
    GRANT SELECT ON public.company_listing_evidence TO indiscreener_app;
  END IF;
END;
$listing_acl$;
