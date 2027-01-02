-- F50: separate disclosed ownership measures. Existing mixed-source rows are
-- retained unchanged and deliberately not upgraded based on their source label.
CREATE TABLE IF NOT EXISTS public.shareholding_ownership_evidence (
  company_id INT NOT NULL,
  quarter_end DATE NOT NULL,
  measure TEXT NOT NULL CHECK (measure IN ('PROMOTER_TOTAL','PUBLIC_TOTAL','PUBLIC_NON_INSTITUTIONAL','FII','DII','GOVERNMENT','PROMOTER_PLEDGED_PCT_OF_PROMOTER')),
  holding_percent NUMERIC(10,6) NOT NULL CHECK (holding_percent >= 0 AND holding_percent <= 100),
  security_isin VARCHAR(20) NOT NULL CHECK (length(security_isin) > 0),
  source TEXT NOT NULL CHECK (source IN ('NSE_SHP_MASTER','ISSUER_SHP_XBRL','NSE_SHP_XBRL')),
  source_url TEXT NOT NULL CHECK (source_url ~ '^https://'),
  source_sha256 CHAR(64) NOT NULL CHECK (source_sha256 ~ '^[0-9a-f]{64}$'),
  digest_kind TEXT NOT NULL CHECK (digest_kind IN ('SERIALIZED_SOURCE_ROW','ORIGINAL_DOCUMENT')),
  reviewed_by TEXT,
  observed_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
  PRIMARY KEY (company_id, quarter_end, measure),
  FOREIGN KEY (company_id, quarter_end) REFERENCES public.shareholding_patterns(company_id, quarter_end) ON DELETE RESTRICT,
  CHECK ((source = 'NSE_SHP_MASTER' AND measure IN ('PROMOTER_TOTAL','PUBLIC_TOTAL') AND digest_kind='SERIALIZED_SOURCE_ROW')
    OR (source IN ('ISSUER_SHP_XBRL','NSE_SHP_XBRL') AND digest_kind='ORIGINAL_DOCUMENT' AND reviewed_by IS NOT NULL AND length(btrim(reviewed_by)) > 0))
);

-- API/sync runtime may ingest master totals but must not assert owner review
-- or replace an existing reviewed document observation.
CREATE OR REPLACE FUNCTION public.guard_reviewed_ownership_evidence()
RETURNS trigger LANGUAGE plpgsql SET search_path=pg_catalog,public AS $guard$
BEGIN
  IF current_user = 'indiscreener_app' AND
    (NEW.source <> 'NSE_SHP_MASTER' OR (TG_OP='UPDATE' AND OLD.source <> 'NSE_SHP_MASTER')) THEN
    RAISE EXCEPTION 'Reviewed ownership evidence requires migration/evidence owner' USING ERRCODE='42501';
  END IF;
  RETURN NEW;
END;
$guard$;
REVOKE ALL ON FUNCTION public.guard_reviewed_ownership_evidence() FROM PUBLIC;
DROP TRIGGER IF EXISTS guard_reviewed_ownership_evidence ON public.shareholding_ownership_evidence;
CREATE TRIGGER guard_reviewed_ownership_evidence BEFORE INSERT OR UPDATE ON public.shareholding_ownership_evidence
FOR EACH ROW EXECUTE FUNCTION public.guard_reviewed_ownership_evidence();

-- This single serialization boundary is used by the API and research tools.
-- A missing measure is unknown, not a zero. Legacy values are available for
-- provenance review only; the ambiguous legacy public column is never reused.
CREATE OR REPLACE VIEW public.shareholding_patterns_resolved WITH (security_invoker=true) AS
SELECT sp.id, sp.company_id, sp.quarter_end, sp.quarter_name,
  ev.promoter_holding, ev.promoter_pledged, ev.fii_holding, ev.dii_holding, ev.government_holding,
  NULL::numeric AS public_holding,
  ev.public_total_holding,
  CASE WHEN ev.public_total_holding IS NOT NULL AND ev.public_non_institutional_holding IS NOT NULL
    AND (ev.public_non_institutional_holding > ev.public_total_holding OR ev.total_isin IS DISTINCT FROM ev.subset_isin)
    THEN NULL ELSE ev.public_non_institutional_holding END AS public_non_institutional_holding,
  (ev.public_total_holding IS NOT NULL AND ev.public_non_institutional_holding IS NOT NULL
    AND (ev.public_non_institutional_holding > ev.public_total_holding OR ev.total_isin IS DISTINCT FROM ev.subset_isin)) AS public_ownership_conflict,
  COALESCE(ev.evidence, '{}'::jsonb) AS ownership_evidence,
  jsonb_build_object('basis','UNVERIFIED_LEGACY','row_source',sp.source,'row_as_of',sp.as_of,
    'promoter_holding',sp.promoter_holding,'promoter_pledged',sp.promoter_pledged,'fii_holding',sp.fii_holding,
    'dii_holding',sp.dii_holding,'government_holding',sp.government_holding,'public_holding',sp.public_holding,
    'num_shareholders',sp.num_shareholders) AS legacy_reported
FROM public.shareholding_patterns sp
LEFT JOIN LATERAL (
  SELECT max(holding_percent) FILTER (WHERE measure='PROMOTER_TOTAL') AS promoter_holding,
    max(holding_percent) FILTER (WHERE measure='PROMOTER_PLEDGED_PCT_OF_PROMOTER') AS promoter_pledged,
    max(holding_percent) FILTER (WHERE measure='FII') AS fii_holding,
    max(holding_percent) FILTER (WHERE measure='DII') AS dii_holding,
    max(holding_percent) FILTER (WHERE measure='GOVERNMENT') AS government_holding,
    max(holding_percent) FILTER (WHERE measure='PUBLIC_TOTAL') AS public_total_holding,
    max(holding_percent) FILTER (WHERE measure='PUBLIC_NON_INSTITUTIONAL') AS public_non_institutional_holding,
    max(security_isin) FILTER (WHERE measure='PUBLIC_TOTAL') AS total_isin,
    max(security_isin) FILTER (WHERE measure='PUBLIC_NON_INSTITUTIONAL') AS subset_isin,
    jsonb_object_agg(measure,jsonb_build_object('holding_percent',holding_percent::text,'source',source,
      'security_isin',security_isin,'period_end',quarter_end,'source_url',source_url,'source_sha256',source_sha256,
      'digest_kind',digest_kind,'observed_at',observed_at)) AS evidence
  FROM public.shareholding_ownership_evidence e
  WHERE e.company_id=sp.company_id AND e.quarter_end=sp.quarter_end
) ev ON true;

DO $acl$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname='indiscreener_app') THEN
    REVOKE DELETE, TRUNCATE ON public.shareholding_ownership_evidence FROM indiscreener_app;
    GRANT SELECT, INSERT, UPDATE ON public.shareholding_ownership_evidence TO indiscreener_app;
    REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON public.shareholding_patterns_resolved FROM indiscreener_app;
    GRANT SELECT ON public.shareholding_patterns_resolved TO indiscreener_app;
  END IF;
END;
$acl$;
