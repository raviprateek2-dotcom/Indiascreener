import pg from 'pg';
import dotenv from 'dotenv';

dotenv.config();

const rawConnectionString = process.env.DATABASE_URL?.trim();
if (!rawConnectionString && (process.env.NODE_ENV === 'production' || process.env.VERCEL === '1')) {
  throw new Error('FATAL: DATABASE_URL environment variable must be set in production.');
}
const connectionString = rawConnectionString || undefined;
const statementTimeout = parseInt(process.env.STATEMENT_TIMEOUT_MS || '3000', 10);

export const pool = new pg.Pool({
  ...(connectionString ? { connectionString } : {}),
  max: 20,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 5000,
  statement_timeout: statementTimeout,
});

pool.on('error', (err) => {
  console.error('[PostgreSQL Pool Error]:', err.message);
});

export async function query<T extends pg.QueryResultRow = Record<string, unknown>>(text: string, params: unknown[] = []): Promise<pg.QueryResult<T>> {
  const start = Date.now();
  const res = await pool.query<T>(text, params);
  const duration = Date.now() - start;
  if (process.env.NODE_ENV === 'development' && duration > 500) {
    console.warn(`[Slow Query - ${duration}ms]: ${text.substring(0, 100)}`);
  }
  return res;
}

export async function refreshMaterializedView(): Promise<void> {
  await pool.query('REFRESH MATERIALIZED VIEW CONCURRENTLY mv_company_ttm_ratios');
}

export async function checkDatabaseHealth(): Promise<boolean> {
  try {
    const res = await pool.query('SELECT 1 as alive');
    return res.rows[0]?.alive === 1;
  } catch {
    return false;
  }
}

export async function queryResearch<T extends pg.QueryResultRow = Record<string, unknown>>(sql: string, params: unknown[] = []) {
  const client = await pool.connect();
  let broken = false;
  try {
    await client.query('BEGIN READ ONLY');
    await client.query("SET LOCAL statement_timeout = '5000ms'");
    const result = await client.query<T>(sql, params);
    await client.query('COMMIT');
    return result;
  } catch (error) {
    try {
      await client.query('ROLLBACK');
    } catch {
      broken = true;
    }
    throw error;
  } finally {
    client.release(broken);
  }
}
