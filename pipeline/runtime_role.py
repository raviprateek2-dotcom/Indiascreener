"""Validate the authenticated scheduler service role before database operations."""
from __future__ import annotations

from typing import Any

# Actual current/session roles, not a username parsed from a secret.
# Missing objects or unexpected/null privileges are considered failure.
_PROBE = """
SELECT current_user::text, session_user::text,
       r.rolcanlogin AND NOT (r.rolsuper OR r.rolcreatedb OR r.rolcreaterole
         OR r.rolreplication OR r.rolbypassrls)
       AND NOT EXISTS (SELECT 1 FROM pg_catalog.pg_auth_members WHERE member=r.oid)
       AND NOT pg_catalog.has_database_privilege(r.oid,current_database(),'CREATE')
       AND NOT EXISTS (
         SELECT 1 FROM pg_catalog.pg_namespace n
         WHERE n.nspname NOT IN ('pg_catalog','information_schema')
           AND n.nspname NOT LIKE 'pg_toast%%' AND n.nspname NOT LIKE 'pg_temp_%%'
           AND (n.nspowner=r.oid OR pg_catalog.has_schema_privilege(r.oid,n.oid,'CREATE')))
       AND NOT EXISTS (
          SELECT 1 FROM pg_catalog.pg_class c JOIN pg_catalog.pg_namespace n ON n.oid=c.relnamespace
          WHERE c.relowner=r.oid AND n.nspname NOT LIKE 'pg_temp_%%' AND n.nspname NOT LIKE 'pg_toast%%')
       AND NOT EXISTS (SELECT 1 FROM pg_catalog.pg_proc p WHERE p.proowner=r.oid),
       NOT pg_catalog.has_table_privilege(r.oid,to_regclass('public.users'),'SELECT,INSERT,UPDATE,DELETE,TRUNCATE'),
       pg_catalog.has_table_privilege(r.oid,to_regclass('public.dataset_freshness'),'SELECT'),
       CASE %s
         WHEN 'indiscreener_maintenance' THEN
           pg_catalog.has_table_privilege(r.oid,to_regclass('public.companies'),'UPDATE')
           AND pg_catalog.has_table_privilege(r.oid,to_regclass('public.price_history'),'INSERT')
           AND pg_catalog.has_table_privilege(r.oid,to_regclass('public.price_history'),'UPDATE')
           AND pg_catalog.has_sequence_privilege(r.oid,to_regclass('public.price_history_id_seq'),'USAGE')
           AND pg_catalog.has_sequence_privilege(r.oid,to_regclass('public.ingestion_runs_id_seq'),'USAGE')
           AND NOT pg_catalog.has_table_privilege(r.oid,to_regclass('public.price_history'),'DELETE,TRUNCATE')
           AND pg_catalog.has_function_privilege(r.oid,to_regprocedure('public.refresh_company_ttm_ratios()'),'EXECUTE')
         WHEN 'indiscreener_watchdog' THEN
           NOT pg_catalog.has_table_privilege(r.oid,to_regclass('public.dataset_freshness'),'INSERT,UPDATE,DELETE,TRUNCATE')
           AND NOT pg_catalog.has_table_privilege(r.oid,to_regclass('public.companies'),'SELECT,INSERT,UPDATE,DELETE,TRUNCATE')
           AND NOT pg_catalog.has_function_privilege(r.oid,to_regprocedure('public.refresh_company_ttm_ratios()'),'EXECUTE')
         ELSE false
       END
FROM pg_catalog.pg_roles r WHERE r.rolname=current_user
"""


def require_runtime_role(cursor: Any, expected: str) -> None:
    if expected not in ("indiscreener_maintenance", "indiscreener_watchdog"):
        raise ValueError("Unsupported restricted runtime role")
    cursor.execute(_PROBE, (expected,))
    row = cursor.fetchone()
    if not row or len(row) != 6 or tuple(row[:2]) != (expected, expected) or any(value is not True for value in row[2:]):
        raise RuntimeError("Restricted database role attestation failed")
