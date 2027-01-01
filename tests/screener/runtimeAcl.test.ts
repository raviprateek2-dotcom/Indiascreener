import fs from "node:fs";
import { describe, expect, it } from "vitest";
import pg, { type PoolClient } from "pg";
import { randomBytes } from "node:crypto";
import { pool } from "../../src/screener/db/pool.js";
import {
  attestRuntimeRole,
  runtimeRoleVerifier,
} from "../../src/screener/db/runtimeRoleAttestation.js";

const readSql = (file: string) =>
  fs.readFileSync(
    new URL(`../../src/screener/db/${file}`, import.meta.url),
    "utf8",
  );

async function denied(client: PoolClient, sql: string) {
  await client.query("SAVEPOINT deny_check");
  try {
    await expect(client.query(sql)).rejects.toMatchObject({ code: "42501" });
  } finally {
    await client.query("ROLLBACK TO SAVEPOINT deny_check");
    await client.query("RELEASE SAVEPOINT deny_check");
  }
}

async function verifyOwnershipAcl(c: PoolClient) {
  await c.query(
    "SELECT company_id FROM public.shareholding_patterns_resolved LIMIT 1",
  );
  await denied(c, "DELETE FROM public.shareholding_ownership_evidence");
  await denied(
    c,
    `INSERT INTO public.shareholding_ownership_evidence(company_id,quarter_end,measure,holding_percent,security_isin,source,source_url,source_sha256,digest_kind,reviewed_by)
    SELECT company_id,quarter_end,'PUBLIC_NON_INSTITUTIONAL',10,'TEST','ISSUER_SHP_XBRL','https://example.invalid/test',repeat('a',64),'ORIGINAL_DOCUMENT','UNAUTHORIZED'
    FROM public.shareholding_patterns LIMIT 1`,
  );
}

async function verifyVersionTrigger(app: pg.Client): Promise<number> {
  // A restricted writer's owner-only trigger appends a version atomically.
  const statementId: number = (
    await app.query(
      "SELECT id FROM public.financial_statements ORDER BY id LIMIT 1",
    )
  ).rows[0].id;
  const previous = (
    await app.query(
      "SELECT count(*)::int AS n FROM public.financial_statement_versions WHERE statement_id=$1",
      [statementId],
    )
  ).rows[0].n;
  await app.query(
    "UPDATE public.financial_statements SET net_profit=net_profit+1 WHERE id=$1",
    [statementId],
  );
  expect(
    (
      await app.query(
        "SELECT count(*)::int AS n FROM public.financial_statement_versions WHERE statement_id=$1",
        [statementId],
      )
    ).rows[0].n,
  ).toBe(previous + 1);
  return statementId;
}

async function verifyAuthenticatedPool(
  owner: PoolClient,
  app: pg.Client,
  url: URL,
  password: string,
) {
  await expect(attestRuntimeRole(owner, "indiscreener_app")).rejects.toThrow(
    "Restricted database role attestation failed",
  );
  await expect(
    attestRuntimeRole(app, "indiscreener_maintenance"),
  ).rejects.toThrow("Restricted database role attestation failed");
  await expect(
    attestRuntimeRole(app, "indiscreener_app", "unexpected_database"),
  ).rejects.toThrow("Restricted database role attestation failed");

  // Real pool verification, including a positive and a wrong-role connection.
  const appUrl = new URL(url);
  appUrl.username = "indiscreener_app";
  appUrl.password = password;
  const verified = new pg.Pool({
    connectionString: appUrl.toString(),
    verify: runtimeRoleVerifier("indiscreener_app"),
  });
  const mismatched = new pg.Pool({
    connectionString: appUrl.toString(),
    verify: runtimeRoleVerifier("indiscreener_maintenance"),
  });
  try {
    expect(
      (await verified.query("SELECT current_user AS role")).rows[0]?.role,
    ).toBe("indiscreener_app");
    await expect(mismatched.query("SELECT 1")).rejects.toThrow(
      "Restricted database role attestation failed",
    );
    // Detect real privilege drift instead of trusting a role name.
    try {
      await owner.query("GRANT CREATE ON SCHEMA public TO indiscreener_app");
      await expect(attestRuntimeRole(app, "indiscreener_app")).rejects.toThrow(
        "Restricted database role attestation failed",
      );
    } finally {
      await owner.query("REVOKE CREATE ON SCHEMA public FROM indiscreener_app");
    }
    expect(
      (await attestRuntimeRole(app, "indiscreener_app")).no_persistent_ddl,
    ).toBe(true);
  } finally {
    await verified.end();
    await mismatched.end();
  }
}

describe("F88 owner-only schema and least-privilege ACLs", () => {
  it("preserves existing rows and proves runtime CRUD, DDL denial and exact maintenance capability on real Postgres", async () => {
    const url = new URL(process.env.DATABASE_URL ?? "");
    if (
      !["127.0.0.1", "localhost", "[::1]"].includes(url.hostname) ||
      url.pathname !== "/rhea_screener"
    ) {
      throw new Error(
        "F88 role tests require the isolated loopback screener database",
      );
    }
    const c = await pool.connect();
    try {
      await c.query("BEGIN");
      // All role/schema/grant changes are rolled back even when an assertion fails.
      await c.query(readSql("runtime_schema.sql"));
      const saved = await c.query<{ id: number }>(
        "INSERT INTO public.digest_subscribers(email) VALUES ('acl-probe@example.invalid') RETURNING id",
      );
      await c.query(readSql("runtime_schema.sql"));
      expect(
        (
          await c.query(
            "SELECT id FROM public.digest_subscribers WHERE email = $1",
            ["acl-probe@example.invalid"],
          )
        ).rows[0]?.id,
      ).toBe(saved.rows[0]?.id);

      await c.query(
        "CREATE ROLE indiscreener_app NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS",
      );
      await c.query(
        "CREATE ROLE indiscreener_maintenance NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS",
      );
      await c.query(
        "CREATE ROLE indiscreener_watchdog NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS",
      );
      await c.query(readSql("runtime_acl.sql"));
      await c.query(readSql("runtime_acl.sql")); // idempotent grants
      await c.query(readSql("digest_email_outbox.sql")); // migration after role provisioning

      await c.query("SET LOCAL ROLE indiscreener_app");
      expect((await c.query("SELECT current_user AS role")).rows[0]?.role).toBe(
        "indiscreener_app",
      );
      expect(
        (
          await c.query(
            "SELECT count(*)::int AS n FROM public.mv_company_ttm_ratios",
          )
        ).rows[0]?.n,
      ).toBeGreaterThan(0);
      const inserted = await c.query<{ id: number }>(
        "INSERT INTO public.digest_subscribers(email) VALUES ('acl-runtime@example.invalid') RETURNING id",
      );
      expect(inserted.rows[0]?.id).toBeGreaterThan(0);
      expect(
        (
          await c.query(
            "UPDATE public.digest_subscribers SET email = $1 WHERE id = $2",
            ["acl-runtime-updated@example.invalid", inserted.rows[0]?.id],
          )
        ).rowCount,
      ).toBe(1);
      expect(
        (
          await c.query("DELETE FROM public.digest_subscribers WHERE id = $1", [
            inserted.rows[0]?.id,
          ])
        ).rowCount,
      ).toBe(1);
      await c.query(
        "SELECT company_id FROM public.company_listing_evidence LIMIT 1",
      );
      await denied(c, "DELETE FROM public.company_listing_evidence");
      await verifyOwnershipAcl(c);
      await c.query(
        "SELECT version_id FROM public.financial_statement_versions LIMIT 1",
      );
      await denied(c, "DELETE FROM public.financial_statement_versions");
      await denied(
        c,
        "UPDATE public.financial_statement_versions SET event=event",
      );
      await denied(c, "CREATE TABLE public.acl_must_not_create (id INT)");
      await denied(
        c,
        "ALTER TABLE public.digest_subscribers ADD COLUMN forbidden INT",
      );
      await denied(c, "DROP TABLE public.digest_subscribers");
      await denied(c, "TRUNCATE TABLE public.digest_subscribers");
      await c.query(
        "SELECT notification_id FROM public.digest_email_outbox LIMIT 1",
      );
      expect(
        (
          await c.query(
            "SELECT has_table_privilege(current_user, 'public.digest_email_outbox', 'INSERT, UPDATE') AS allowed",
          )
        ).rows[0]?.allowed,
      ).toBe(true);
      await denied(c, "TRUNCATE TABLE public.digest_email_outbox");
      await denied(
        c,
        "REFRESH MATERIALIZED VIEW CONCURRENTLY public.mv_company_ttm_ratios",
      );
      await denied(c, "SELECT public.refresh_company_ttm_ratios()");
      expect(
        (
          await c.query(
            "SELECT has_table_privilege(current_user, 'public.digest_subscribers', 'SELECT WITH GRANT OPTION') AS can_grant",
          )
        ).rows[0]?.can_grant,
      ).toBe(false);
      // SET ROLE uses session_user (the test owner), so it is not a valid
      // negative test on this connection. Inspect actual role membership.
      expect(
        (
          await c.query(
            "SELECT pg_has_role('indiscreener_app', 'indiscreener_maintenance', 'MEMBER') AS can_inherit",
          )
        ).rows[0]?.can_inherit,
      ).toBe(false);

      await c.query("SET LOCAL ROLE NONE");
      await c.query("SET LOCAL ROLE indiscreener_maintenance");
      expect((await c.query("SELECT current_user AS role")).rows[0]?.role).toBe(
        "indiscreener_maintenance",
      );
      expect(
        (await c.query("SELECT count(*)::int AS n FROM public.companies"))
          .rows[0]?.n,
      ).toBeGreaterThan(0);
      await denied(c, "SELECT id FROM public.users LIMIT 1");
      await denied(
        c,
        "SELECT notification_id FROM public.digest_email_outbox LIMIT 1",
      );
      await denied(c, "ALTER TABLE public.companies ADD COLUMN forbidden INT");
      await denied(
        c,
        "REFRESH MATERIALIZED VIEW CONCURRENTLY public.mv_company_ttm_ratios",
      );
      // Grant/DDL verification occurs in an uncommitted transaction. A real
      // concurrent refresh here can deadlock with autovacuum of the view.
      // The separate committed-login test below actually verifies execution.
      expect(
        (
          await c.query(
            "SELECT has_function_privilege(current_user, 'public.refresh_company_ttm_ratios()', 'EXECUTE') AS allowed",
          )
        ).rows[0]?.allowed,
      ).toBe(true);
      await c.query("SET LOCAL ROLE NONE");
      await c.query("SET LOCAL ROLE indiscreener_watchdog");
      await c.query("SELECT * FROM public.dataset_freshness LIMIT 1");
      await denied(
        c,
        "INSERT INTO public.dataset_freshness(dataset_key, source, as_of) VALUES ('acl_probe', 'TEST', CURRENT_DATE)",
      );
      await denied(c, "SELECT id FROM public.users LIMIT 1");
      await denied(
        c,
        "SELECT notification_id FROM public.digest_email_outbox LIMIT 1",
      );
      await denied(c, "SELECT public.refresh_company_ttm_ratios()");
    } finally {
      try {
        await c.query("ROLLBACK");
      } finally {
        c.release();
      }
    }
  }, 90_000);
});

describe("F88 actual login and pool attestation", () => {
  it("authenticates independent restricted database logins and denies role escalation", async () => {
    const url = new URL(process.env.DATABASE_URL ?? "");
    if (
      !["127.0.0.1", "localhost", "[::1]"].includes(url.hostname) ||
      url.pathname !== "/rhea_screener"
    )
      throw new Error("Disposable loopback database required");
    const roles = [
      "indiscreener_app",
      "indiscreener_maintenance",
      "indiscreener_watchdog",
    ] as const;
    const owner = await pool.connect();
    const clients: pg.Client[] = [];
    let created = false;
    try {
      expect(
        (
          await owner.query(
            "SELECT count(*)::int AS n FROM pg_roles WHERE rolname=ANY($1::text[])",
            [roles],
          )
        ).rows[0]?.n,
      ).toBe(0);
      const credentials = roles.map((role) => ({
        role,
        password: randomBytes(32).toString("hex"),
      }));
      await owner.query("BEGIN");
      try {
        for (const entry of credentials) {
          // Static role identifiers and hex-only generated disposable passwords.
          await owner.query(
            `CREATE ROLE ${entry.role} LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS PASSWORD '${entry.password}'`,
          );
        }
        await owner.query(readSql("runtime_acl.sql"));
        await owner.query("COMMIT");
        created = true;
      } catch (error) {
        await owner.query("ROLLBACK");
        throw error;
      }
      const [app, maintenance, watchdog] = await Promise.all(
        credentials.map(async (entry) => {
          const connection = new URL(url);
          connection.username = entry.role;
          connection.password = entry.password;
          const client = new pg.Client({
            connectionString: connection.toString(),
            connectionTimeoutMillis: 5000,
          });
          clients.push(client);
          await client.connect();
          const identity = await client.query(
            "SELECT current_user AS current,session_user AS session",
          );
          expect(identity.rows[0]).toEqual({
            current: entry.role,
            session: entry.role,
          });
          const attestation = await attestRuntimeRole(
            client,
            entry.role,
            "rhea_screener",
          );
          expect(attestation).toMatchObject({
            current_role: entry.role,
            session_role: entry.role,
            non_elevated: true,
            no_persistent_ddl: true,
            expected_access: true,
          });
          return client;
        }),
      );
      await verifyAuthenticatedPool(owner, app!, url, credentials[0]!.password);

      await app!.query("BEGIN");
      await app!.query(
        "INSERT INTO public.digest_subscribers(email) VALUES ('acl-login@example.invalid')",
      );
      const statementId = await verifyVersionTrigger(app!);
      await expect(
        app!.query("SET ROLE indiscreener_maintenance"),
      ).rejects.toMatchObject({ code: "42501" });
      await app!.query("ROLLBACK");
      await expect(
        app!.query(
          "DELETE FROM public.financial_statement_versions WHERE statement_id=$1",
          [statementId],
        ),
      ).rejects.toMatchObject({ code: "42501" });
      await expect(
        app!.query("SELECT public.refresh_company_ttm_ratios()"),
      ).rejects.toMatchObject({ code: "42501" });
      await expect(
        app!.query("CREATE TABLE public.forbidden_login_ddl(id int)"),
      ).rejects.toMatchObject({ code: "42501" });
      await maintenance!.query("SET statement_timeout='60000ms'");
      await maintenance!.query("SELECT public.refresh_company_ttm_ratios()");
      await expect(
        maintenance!.query("SELECT id FROM public.users LIMIT 1"),
      ).rejects.toMatchObject({ code: "42501" });
      await watchdog!.query("SELECT * FROM public.dataset_freshness LIMIT 1");
      await expect(
        watchdog!.query("SELECT id FROM public.users LIMIT 1"),
      ).rejects.toMatchObject({ code: "42501" });
      await expect(
        watchdog!.query("UPDATE public.dataset_freshness SET status=status"),
      ).rejects.toMatchObject({ code: "42501" });
      const wrong = new URL(url);
      wrong.username = credentials[0]!.role;
      wrong.password = randomBytes(32).toString("hex");
      const deniedLogin = new pg.Client({
        connectionString: wrong.toString(),
        connectionTimeoutMillis: 5000,
      });
      try {
        await expect(deniedLogin.connect()).rejects.toMatchObject({
          code: "28P01",
        });
      } finally {
        await deniedLogin.end().catch(() => {});
      }
    } finally {
      await Promise.allSettled(clients.map((c) => c.end()));
      try {
        if (created) {
          // The precondition confirmed these roles did not exist. Drop only the
          // roles generated in the disposable CI database and remove their grants.
          await owner.query("BEGIN");
          try {
            await owner.query(
              "DROP OWNED BY indiscreener_app, indiscreener_maintenance, indiscreener_watchdog",
            );
            await owner.query(
              "DROP ROLE indiscreener_app, indiscreener_maintenance, indiscreener_watchdog",
            );
            await owner.query("COMMIT");
          } catch (error) {
            await owner.query("ROLLBACK");
            throw error;
          }
        }
      } finally {
        owner.release();
      }
    }
  }, 90_000);
});
