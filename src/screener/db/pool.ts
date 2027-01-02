import pg from "pg";
import dotenv from "dotenv";
import {
  attestRuntimeRole,
  runtimeRoleVerifier,
} from "./runtimeRoleAttestation.js";

dotenv.config();

const rawConnectionString = process.env.DATABASE_URL?.trim();
if (
  !rawConnectionString &&
  (process.env.NODE_ENV === "production" || process.env.VERCEL === "1")
) {
  throw new Error(
    "FATAL: DATABASE_URL environment variable must be set in production.",
  );
}
const connectionString = rawConnectionString || undefined;
// Vercel functions must use the dedicated role. A CLI running migrations
// outside Vercel retains its owner workflow; a local/staging API can opt in.
const enforceAppRole =
  process.env.VERCEL === "1" ||
  process.env.SCREENER_ENFORCE_RUNTIME_ROLE === "1";
const statementTimeout = parseInt(
  process.env.STATEMENT_TIMEOUT_MS || "3000",
  10,
);

export const pool = new pg.Pool({
  ...(connectionString ? { connectionString } : {}),
  ...(enforceAppRole
    ? { verify: runtimeRoleVerifier("indiscreener_app") }
    : {}),
  max: 20,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 5000,
  statement_timeout: statementTimeout,
});

pool.on("error", (err) => {
  console.error("[PostgreSQL Pool Error]:", err.message);
});

export async function query<
  T extends pg.QueryResultRow = Record<string, unknown>,
>(text: string, params: unknown[] = []): Promise<pg.QueryResult<T>> {
  const start = Date.now();
  const res = await pool.query<T>(text, params);
  const duration = Date.now() - start;
  if (process.env.NODE_ENV === "development" && duration > 500) {
    console.warn(`[Slow Query - ${duration}ms]: ${text.substring(0, 100)}`);
  }
  return res;
}

// Keep publication privileges off the normal application login. In production
// an absent maintenance credential must fail the refresh, never borrow the
// runtime/owner connection. Development and isolated CI may use their owner.
let maintenancePool: pg.Pool | undefined;
function getMaintenancePool(): pg.Pool {
  const url = process.env.MAINTENANCE_DATABASE_URL?.trim();
  const production =
    process.env.NODE_ENV === "production" ||
    process.env.VERCEL === "1" ||
    enforceAppRole;
  if (!url) {
    if (production)
      throw new Error(
        "MAINTENANCE_DATABASE_URL is required for production ratio refresh",
      );
    return pool;
  }
  if (production && url === process.env.DATABASE_URL?.trim()) {
    throw new Error(
      "MAINTENANCE_DATABASE_URL must use a separate production login",
    );
  }
  if (!maintenancePool) {
    maintenancePool = new pg.Pool({
      connectionString: url,
      ...(production
        ? { verify: runtimeRoleVerifier("indiscreener_maintenance") }
        : {}),
      max: 2,
      idleTimeoutMillis: 30_000,
      connectionTimeoutMillis: 5_000,
      statement_timeout: statementTimeout,
    });
    maintenancePool.on("error", () => {
      console.error("[PostgreSQL maintenance pool error]");
    });
  }
  return maintenancePool;
}

export async function queryMaintenance<
  T extends pg.QueryResultRow = Record<string, unknown>,
>(text: string, params: unknown[] = []): Promise<pg.QueryResult<T>> {
  return getMaintenancePool().query<T>(text, params);
}

export async function withMaintenanceTransaction<T>(
  work: (client: pg.PoolClient) => Promise<T>,
): Promise<T> {
  const client = await getMaintenancePool().connect();
  let broken = false;
  try {
    await client.query("BEGIN");
    const result = await work(client);
    await client.query("COMMIT");
    return result;
  } catch (error) {
    try {
      await client.query("ROLLBACK");
    } catch {
      broken = true;
    }
    throw error;
  } finally {
    client.release(broken);
  }
}

function refreshTimeout(): number {
  const timeout = Number(
    process.env.MATERIALIZED_VIEW_REFRESH_TIMEOUT_MS ?? "60000",
  );
  if (!Number.isInteger(timeout) || timeout < 1000 || timeout > 300000) {
    throw new Error(
      "MATERIALIZED_VIEW_REFRESH_TIMEOUT_MS must be an integer between 1000 and 300000",
    );
  }
  return timeout;
}

// The caller may include this refresh in the same transaction as publication.
// Scope the longer statement budget locally, never to the interactive pool.
export async function refreshMaterializedViewInTransaction(
  client: pg.PoolClient,
  timeout = refreshTimeout(),
): Promise<void> {
  await client.query("SELECT set_config($1, $2, true)", [
    "statement_timeout",
    `${timeout}ms`,
  ]);
  await client.query("SELECT public.refresh_company_ttm_ratios()");
}

export async function refreshMaterializedView(): Promise<void> {
  const timeout = refreshTimeout();
  await withMaintenanceTransaction((client) =>
    refreshMaterializedViewInTransaction(client, timeout),
  );
}

export async function checkDatabaseHealth(): Promise<boolean> {
  try {
    if (enforceAppRole) {
      // Also re-check privilege drift on readiness, not just new pool connections.
      await attestRuntimeRole(pool, "indiscreener_app");
      return true;
    }
    const res = await pool.query("SELECT 1 as alive");
    return res.rows[0]?.alive === 1;
  } catch {
    return false;
  }
}

export async function queryResearch<
  T extends pg.QueryResultRow = Record<string, unknown>,
>(sql: string, params: unknown[] = []) {
  const client = await pool.connect();
  let broken = false;
  try {
    await client.query("BEGIN READ ONLY");
    await client.query("SET LOCAL statement_timeout = '5000ms'");
    const result = await client.query<T>(sql, params);
    await client.query("COMMIT");
    return result;
  } catch (error) {
    try {
      await client.query("ROLLBACK");
    } catch {
      broken = true;
    }
    throw error;
  } finally {
    client.release(broken);
  }
}
