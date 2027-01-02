-- F38: preserve normalized statement history from installation forward.
-- Existing statements are baselines observed at installation, not a claimed
-- reconstruction of publication or retrieval dates. No source timestamp is invented.
CREATE TABLE IF NOT EXISTS public.financial_statement_versions (
  version_id BIGSERIAL PRIMARY KEY,
  statement_id INT NOT NULL,
  company_id INT NOT NULL,
  statement_type VARCHAR(20) NOT NULL,
  reporting_type VARCHAR(20) NOT NULL,
  period_end DATE NOT NULL,
  source VARCHAR(50) NOT NULL,
  event TEXT NOT NULL CHECK (event IN ('BASELINE', 'INSERT', 'UPDATE', 'DELETE')),
  observed_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
  source_published_at TIMESTAMPTZ,
  source_retrieved_at TIMESTAMPTZ,
  row_snapshot JSONB NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_statement_versions_as_known
  ON public.financial_statement_versions(company_id, statement_type, reporting_type, period_end, observed_at DESC, version_id DESC);
CREATE INDEX IF NOT EXISTS idx_statement_versions_statement
  ON public.financial_statement_versions(statement_id);
-- Serialize installation with writers; otherwise a statement could be revised
-- between baseline capture and trigger installation.
LOCK TABLE public.financial_statements IN SHARE ROW EXCLUSIVE MODE;
INSERT INTO public.financial_statement_versions
  (statement_id, company_id, statement_type, reporting_type, period_end, source, event, row_snapshot)
SELECT fs.id, fs.company_id, fs.statement_type, fs.reporting_type, fs.period_end, fs.source, 'BASELINE', to_jsonb(fs)
FROM public.financial_statements fs
WHERE NOT EXISTS (SELECT 1 FROM public.financial_statement_versions v WHERE v.statement_id = fs.id);

CREATE OR REPLACE FUNCTION public.capture_financial_statement_version()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $capture$
DECLARE
  current_row public.financial_statements%ROWTYPE;
  kind TEXT;
BEGIN
  IF TG_OP = 'UPDATE' AND
    (to_jsonb(NEW) - ARRAY['updated_at','created_at','ingested_at']) =
    (to_jsonb(OLD) - ARRAY['updated_at','created_at','ingested_at']) THEN
    RETURN NEW; -- no financial or lineage change
  END IF;
  IF TG_OP = 'DELETE' THEN
    current_row := OLD;
    kind := 'DELETE';
  ELSE
    current_row := NEW;
    kind := TG_OP;
  END IF;
  INSERT INTO public.financial_statement_versions
    (statement_id, company_id, statement_type, reporting_type, period_end, source, event, row_snapshot)
  VALUES (current_row.id, current_row.company_id, current_row.statement_type, current_row.reporting_type,
          current_row.period_end, current_row.source, kind, to_jsonb(current_row));
  IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
  RETURN NEW;
END;
$capture$;
REVOKE ALL ON FUNCTION public.capture_financial_statement_version() FROM PUBLIC;
DROP TRIGGER IF EXISTS capture_financial_statement_version ON public.financial_statements;
CREATE TRIGGER capture_financial_statement_version
AFTER INSERT OR UPDATE OR DELETE ON public.financial_statements
FOR EACH ROW EXECUTE FUNCTION public.capture_financial_statement_version();

-- System-known (not original public availability) time. A deletion is returned
-- as an explicit event so callers must not resurrect it from older versions.
REVOKE ALL ON TABLE public.financial_statement_versions FROM PUBLIC;
DO $ledger_acl$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'indiscreener_app') THEN
    REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON public.financial_statement_versions FROM indiscreener_app;
    REVOKE ALL ON SEQUENCE public.financial_statement_versions_version_id_seq FROM indiscreener_app;
    REVOKE ALL ON FUNCTION public.capture_financial_statement_version() FROM indiscreener_app;
    GRANT SELECT ON public.financial_statement_versions TO indiscreener_app;
  END IF;
END;
$ledger_acl$;
