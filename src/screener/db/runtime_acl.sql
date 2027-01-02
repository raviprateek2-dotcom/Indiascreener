-- F88: optional, explicitly owner-run role provisioning after all migrations.
-- This script DOES NOT create logins or passwords and must run atomically
-- (psql -X --single-transaction -v ON_ERROR_STOP=1 -f runtime_acl.sql).
-- Pre-create the three dedicated logins outside application deployments:
--   indiscreener_app          — API/runtime DML
--   indiscreener_maintenance  — bounded refresh + EOD publisher DML
--   indiscreener_watchdog     — freshness registry SELECT only
-- Never grant any of these roles membership in the database/migration owner.
DO $guard$
DECLARE
  target_role record;
BEGIN
  FOR target_role IN
    SELECT * FROM pg_catalog.pg_roles
    WHERE rolname IN ('indiscreener_app', 'indiscreener_maintenance', 'indiscreener_watchdog')
  LOOP
    IF target_role.rolsuper OR target_role.rolcreatedb OR target_role.rolcreaterole
      OR target_role.rolreplication OR target_role.rolbypassrls
      OR EXISTS (SELECT 1 FROM pg_catalog.pg_auth_members WHERE member = target_role.oid)
      OR pg_catalog.has_schema_privilege(target_role.oid, 'public', 'CREATE')
      OR pg_catalog.has_database_privilege(target_role.oid, current_database(), 'CREATE')
      OR EXISTS (
        SELECT 1 FROM pg_catalog.pg_class c
        JOIN pg_catalog.pg_namespace n ON n.oid = c.relnamespace
        WHERE n.nspname = 'public' AND c.relowner = target_role.oid
      )
      OR EXISTS (
        SELECT 1 FROM pg_catalog.pg_proc p
        JOIN pg_catalog.pg_namespace n ON n.oid = p.pronamespace
        WHERE n.nspname = 'public' AND p.proowner = target_role.oid
      )
    THEN
      RAISE EXCEPTION 'Role % already has elevated privileges or owns schema objects; review manually', target_role.rolname;
    END IF;
  END LOOP;
  IF (SELECT count(*) FROM pg_catalog.pg_roles WHERE rolname IN
      ('indiscreener_app', 'indiscreener_maintenance', 'indiscreener_watchdog')) <> 3 THEN
    RAISE EXCEPTION 'Create all three dedicated non-owner logins before granting roles';
  END IF;
END;
$guard$;

-- These are dedicated roles. Remove previously granted object privileges first.
REVOKE ALL ON ALL TABLES IN SCHEMA public FROM indiscreener_app, indiscreener_maintenance, indiscreener_watchdog;
REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM indiscreener_app, indiscreener_maintenance, indiscreener_watchdog;
REVOKE ALL ON ALL FUNCTIONS IN SCHEMA public FROM indiscreener_app, indiscreener_maintenance, indiscreener_watchdog;
GRANT USAGE ON SCHEMA public TO indiscreener_app, indiscreener_maintenance, indiscreener_watchdog;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO indiscreener_app;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO indiscreener_app;
-- F06: the reviewed listing registry is not writable by runtime.
REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON public.company_listing_evidence, public.financial_statement_versions FROM indiscreener_app;
REVOKE DELETE, TRUNCATE ON public.shareholding_ownership_evidence FROM indiscreener_app;
REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON public.shareholding_patterns_resolved FROM indiscreener_app;
REVOKE ALL ON SEQUENCE public.financial_statement_versions_version_id_seq FROM indiscreener_app;

-- Existing Python EOD publisher writes precisely these four relations; the
-- maintenance connection has no unrestricted user-data or schema privileges.
GRANT SELECT, INSERT, UPDATE ON public.companies, public.price_history,
  public.dataset_freshness, public.ingestion_runs TO indiscreener_maintenance;
GRANT USAGE ON SEQUENCE public.price_history_id_seq TO indiscreener_maintenance;
GRANT USAGE, SELECT ON SEQUENCE public.ingestion_runs_id_seq TO indiscreener_maintenance;
REVOKE ALL ON FUNCTION public.refresh_company_ttm_ratios() FROM PUBLIC, indiscreener_app;
GRANT EXECUTE ON FUNCTION public.refresh_company_ttm_ratios() TO indiscreener_maintenance;
GRANT SELECT ON public.dataset_freshness TO indiscreener_watchdog;

-- Future tables created by this migration owner inherit the runtime grants.
-- Run the reviewed grant step again if a different owner creates objects.
ALTER DEFAULT PRIVILEGES IN SCHEMA public
  GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO indiscreener_app;
ALTER DEFAULT PRIVILEGES IN SCHEMA public
  GRANT USAGE, SELECT ON SEQUENCES TO indiscreener_app;

-- Fail on inherited/public execution of other public SECURITY DEFINER functions.
DO $check$
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_catalog.pg_proc p
    JOIN pg_catalog.pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public' AND p.prosecdef
       AND (pg_catalog.has_function_privilege('indiscreener_app', p.oid, 'EXECUTE')
         OR pg_catalog.has_function_privilege('indiscreener_watchdog', p.oid, 'EXECUTE')
         OR (p.oid <> 'public.refresh_company_ttm_ratios()'::regprocedure
             AND pg_catalog.has_function_privilege('indiscreener_maintenance', p.oid, 'EXECUTE')))
  ) THEN
    RAISE EXCEPTION 'Unexpected executable SECURITY DEFINER routine; review PUBLIC grants';
  END IF;
END;
$check$;
