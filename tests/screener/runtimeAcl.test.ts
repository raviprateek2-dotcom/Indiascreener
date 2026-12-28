import fs from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { PoolClient } from 'pg';
import { pool } from '../../src/screener/db/pool.js';

const readSql = (file: string) => fs.readFileSync(new URL(`../../src/screener/db/${file}`, import.meta.url), 'utf8');

async function denied(client: PoolClient, sql: string) {
  await client.query('SAVEPOINT deny_check');
  try {
    await expect(client.query(sql)).rejects.toMatchObject({ code: '42501' });
  } finally {
    await client.query('ROLLBACK TO SAVEPOINT deny_check');
    await client.query('RELEASE SAVEPOINT deny_check');
  }
}

describe('F88 owner-only schema and least-privilege ACLs', () => {
  it('preserves existing rows and proves runtime CRUD, DDL denial and exact maintenance capability on real Postgres', async () => {
    const url = new URL(process.env.DATABASE_URL ?? '');
    if (!['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname) || url.pathname !== '/rhea_screener') {
      throw new Error('F88 role tests require the isolated loopback screener database');
    }
    const c = await pool.connect();
    try {
      await c.query('BEGIN');
      // All role/schema/grant changes are rolled back even when an assertion fails.
      await c.query(readSql('runtime_schema.sql'));
      const saved = await c.query<{ id: number }>(
        "INSERT INTO public.digest_subscribers(email) VALUES ('acl-probe@example.invalid') RETURNING id",
      );
      await c.query(readSql('runtime_schema.sql'));
      expect((await c.query('SELECT id FROM public.digest_subscribers WHERE email = $1', ['acl-probe@example.invalid'])).rows[0]?.id)
        .toBe(saved.rows[0]?.id);

      await c.query('CREATE ROLE indiscreener_app NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS');
      await c.query('CREATE ROLE indiscreener_maintenance NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS');
      await c.query('CREATE ROLE indiscreener_watchdog NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS');
      await c.query(readSql('runtime_acl.sql'));
      await c.query(readSql('runtime_acl.sql')); // idempotent grants

      await c.query('SET LOCAL ROLE indiscreener_app');
      expect((await c.query('SELECT current_user AS role')).rows[0]?.role).toBe('indiscreener_app');
      expect((await c.query('SELECT count(*)::int AS n FROM public.mv_company_ttm_ratios')).rows[0]?.n).toBeGreaterThan(0);
      const inserted = await c.query<{ id: number }>(
        "INSERT INTO public.digest_subscribers(email) VALUES ('acl-runtime@example.invalid') RETURNING id",
      );
      expect(inserted.rows[0]?.id).toBeGreaterThan(0);
      expect((await c.query('UPDATE public.digest_subscribers SET email = $1 WHERE id = $2', [
        'acl-runtime-updated@example.invalid', inserted.rows[0]?.id,
      ])).rowCount).toBe(1);
      expect((await c.query('DELETE FROM public.digest_subscribers WHERE id = $1', [inserted.rows[0]?.id])).rowCount).toBe(1);
      await denied(c, 'CREATE TABLE public.acl_must_not_create (id INT)');
      await denied(c, 'ALTER TABLE public.digest_subscribers ADD COLUMN forbidden INT');
      await denied(c, 'DROP TABLE public.digest_subscribers');
      await denied(c, 'TRUNCATE TABLE public.digest_subscribers');
      await denied(c, 'REFRESH MATERIALIZED VIEW CONCURRENTLY public.mv_company_ttm_ratios');
      await denied(c, 'SELECT public.refresh_company_ttm_ratios()');
      expect((await c.query(
        "SELECT has_table_privilege(current_user, 'public.digest_subscribers', 'SELECT WITH GRANT OPTION') AS can_grant",
      )).rows[0]?.can_grant).toBe(false);
      // SET ROLE uses session_user (the test owner), so it is not a valid
      // negative test on this connection. Inspect actual role membership.
      expect((await c.query(
        "SELECT pg_has_role('indiscreener_app', 'indiscreener_maintenance', 'MEMBER') AS can_inherit",
      )).rows[0]?.can_inherit).toBe(false);

      await c.query('SET LOCAL ROLE NONE');
      await c.query('SET LOCAL ROLE indiscreener_maintenance');
      expect((await c.query('SELECT current_user AS role')).rows[0]?.role).toBe('indiscreener_maintenance');
      expect((await c.query('SELECT count(*)::int AS n FROM public.companies')).rows[0]?.n).toBeGreaterThan(0);
      await denied(c, 'SELECT id FROM public.users LIMIT 1');
      await denied(c, 'ALTER TABLE public.companies ADD COLUMN forbidden INT');
      await denied(c, 'REFRESH MATERIALIZED VIEW CONCURRENTLY public.mv_company_ttm_ratios');
      await c.query("SET LOCAL statement_timeout = '60000ms'");
      await c.query('SELECT public.refresh_company_ttm_ratios()');
      await c.query('SET LOCAL ROLE NONE');
      await c.query('SET LOCAL ROLE indiscreener_watchdog');
      await c.query('SELECT * FROM public.dataset_freshness LIMIT 1');
      await denied(c, "INSERT INTO public.dataset_freshness(dataset_key, source, as_of) VALUES ('acl_probe', 'TEST', CURRENT_DATE)");
      await denied(c, 'SELECT id FROM public.users LIMIT 1');
      await denied(c, 'SELECT public.refresh_company_ttm_ratios()');
    } finally {
      try {
        await c.query('ROLLBACK');
      } finally {
        c.release();
      }
    }
  }, 90_000);
});
