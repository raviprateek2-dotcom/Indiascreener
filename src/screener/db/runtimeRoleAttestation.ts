import type { PoolClient } from "pg";

export type RuntimeRole =
  | "indiscreener_app"
  | "indiscreener_maintenance"
  | "indiscreener_watchdog";

export interface RoleAttestation {
  current_role: string;
  session_role: string;
  database_name: string;
  non_elevated: boolean;
  no_persistent_ddl: boolean;
  expected_access: boolean;
}

// This read-only probe is evaluated on the actual authenticated session, not
// against the username in a URL. SQL NULL (missing schema/objects), unexpected
// roles, elevated attributes and inherited grants all fail closed.
export const ROLE_ATTESTATION_SQL = `
SELECT current_user::text AS current_role, session_user::text AS session_role,
       current_database()::text AS database_name,
       (r.rolcanlogin AND NOT (r.rolsuper OR r.rolcreatedb OR r.rolcreaterole
          OR r.rolreplication OR r.rolbypassrls)
        AND NOT EXISTS (SELECT 1 FROM pg_catalog.pg_auth_members m WHERE m.member=r.oid)) AS non_elevated,
       (NOT pg_catalog.has_database_privilege(r.oid, current_database(), 'CREATE')
        AND NOT EXISTS (
          SELECT 1 FROM pg_catalog.pg_namespace n
          WHERE n.nspname NOT IN ('pg_catalog','information_schema')
            AND n.nspname NOT LIKE 'pg_toast%' AND n.nspname NOT LIKE 'pg_temp_%'
            AND (n.nspowner=r.oid OR pg_catalog.has_schema_privilege(r.oid,n.oid,'CREATE'))
        )
        AND NOT EXISTS (
          SELECT 1 FROM pg_catalog.pg_class c JOIN pg_catalog.pg_namespace n ON n.oid=c.relnamespace
          WHERE c.relowner=r.oid AND n.nspname NOT LIKE 'pg_temp_%' AND n.nspname NOT LIKE 'pg_toast%'
        )
        AND NOT EXISTS (SELECT 1 FROM pg_catalog.pg_proc p WHERE p.proowner=r.oid)
        ) AS no_persistent_ddl,
       CASE $1::text
         WHEN 'indiscreener_app' THEN
            pg_catalog.has_table_privilege(r.oid, to_regclass('public.digest_subscribers'), 'SELECT')
            AND pg_catalog.has_table_privilege(r.oid, to_regclass('public.digest_subscribers'), 'INSERT')
            AND pg_catalog.has_table_privilege(r.oid, to_regclass('public.digest_subscribers'), 'UPDATE')
            AND pg_catalog.has_table_privilege(r.oid, to_regclass('public.digest_subscribers'), 'DELETE')
            AND NOT pg_catalog.has_table_privilege(r.oid, to_regclass('public.digest_subscribers'), 'SELECT WITH GRANT OPTION')
            AND NOT pg_catalog.has_table_privilege(r.oid, to_regclass('public.digest_subscribers'), 'TRUNCATE')
            AND pg_catalog.has_table_privilege(r.oid, to_regclass('public.mv_company_ttm_ratios'), 'SELECT')
            AND NOT pg_catalog.has_table_privilege(r.oid, to_regclass('public.company_listing_evidence'), 'INSERT,UPDATE,DELETE,TRUNCATE')
            AND NOT pg_catalog.has_table_privilege(r.oid, to_regclass('public.financial_statement_versions'), 'INSERT,UPDATE,DELETE,TRUNCATE')
            AND NOT pg_catalog.has_table_privilege(r.oid, to_regclass('public.shareholding_ownership_evidence'), 'DELETE,TRUNCATE')
            AND NOT pg_catalog.has_function_privilege(r.oid, to_regprocedure('public.refresh_company_ttm_ratios()'), 'EXECUTE')
         WHEN 'indiscreener_maintenance' THEN
            pg_catalog.has_table_privilege(r.oid, to_regclass('public.companies'), 'SELECT')
            AND pg_catalog.has_table_privilege(r.oid, to_regclass('public.companies'), 'UPDATE')
            AND pg_catalog.has_table_privilege(r.oid, to_regclass('public.price_history'), 'SELECT')
            AND pg_catalog.has_table_privilege(r.oid, to_regclass('public.price_history'), 'INSERT')
            AND pg_catalog.has_table_privilege(r.oid, to_regclass('public.price_history'), 'UPDATE')
            AND pg_catalog.has_table_privilege(r.oid, to_regclass('public.dataset_freshness'), 'SELECT')
            AND pg_catalog.has_table_privilege(r.oid, to_regclass('public.dataset_freshness'), 'INSERT')
            AND pg_catalog.has_table_privilege(r.oid, to_regclass('public.dataset_freshness'), 'UPDATE')
            AND pg_catalog.has_table_privilege(r.oid, to_regclass('public.ingestion_runs'), 'SELECT')
            AND pg_catalog.has_table_privilege(r.oid, to_regclass('public.ingestion_runs'), 'INSERT')
            AND pg_catalog.has_sequence_privilege(r.oid, to_regclass('public.price_history_id_seq'), 'USAGE')
            AND pg_catalog.has_sequence_privilege(r.oid, to_regclass('public.ingestion_runs_id_seq'), 'USAGE')
            AND NOT pg_catalog.has_table_privilege(r.oid, to_regclass('public.users'), 'SELECT,INSERT,UPDATE,DELETE,TRUNCATE')
            AND NOT pg_catalog.has_table_privilege(r.oid, to_regclass('public.price_history'), 'DELETE,TRUNCATE')
            AND pg_catalog.has_function_privilege(r.oid, to_regprocedure('public.refresh_company_ttm_ratios()'), 'EXECUTE')
         WHEN 'indiscreener_watchdog' THEN
            pg_catalog.has_table_privilege(r.oid, to_regclass('public.dataset_freshness'), 'SELECT')
            AND NOT pg_catalog.has_table_privilege(r.oid, to_regclass('public.dataset_freshness'), 'INSERT,UPDATE,DELETE,TRUNCATE')
            AND NOT pg_catalog.has_table_privilege(r.oid, to_regclass('public.users'), 'SELECT,INSERT,UPDATE,DELETE,TRUNCATE')
            AND NOT pg_catalog.has_table_privilege(r.oid, to_regclass('public.companies'), 'SELECT,INSERT,UPDATE,DELETE,TRUNCATE')
            AND NOT pg_catalog.has_function_privilege(r.oid, to_regprocedure('public.refresh_company_ttm_ratios()'), 'EXECUTE')
         ELSE false
       END AS expected_access
FROM pg_catalog.pg_roles r WHERE r.rolname=current_user
`;

export async function attestRuntimeRole(
  client: Pick<PoolClient, "query">,
  expectedRole: RuntimeRole,
  expectedDatabase?: string,
): Promise<RoleAttestation> {
  const { rows } = await client.query<RoleAttestation>(ROLE_ATTESTATION_SQL, [
    expectedRole,
  ]);
  const row = rows.length === 1 ? rows[0] : undefined;
  if (
    !row ||
    row.current_role !== expectedRole ||
    row.session_role !== expectedRole ||
    (expectedDatabase !== undefined &&
      row.database_name !== expectedDatabase) ||
    row.non_elevated !== true ||
    row.no_persistent_ddl !== true ||
    row.expected_access !== true
  ) {
    // Deliberately omit actual username, hostname and connection details.
    throw new Error("Restricted database role attestation failed");
  }
  return row;
}

export function runtimeRoleVerifier(role: RuntimeRole) {
  return (client: PoolClient, done: (error?: Error) => void): void => {
    void attestRuntimeRole(client, role).then(
      () => done(),
      () => done(new Error("Restricted database role attestation failed")),
    );
  };
}
