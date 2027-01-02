import pg from "pg";
import { pool } from "./pool.js";

const statementTimeout = parseInt(
  process.env.STATEMENT_TIMEOUT_MS || "3000",
  10,
);

function collectShardUrls(): string[] {
  const urls: string[] = [];
  if (process.env.PRICE_DB_URLS) {
    for (const part of process.env.PRICE_DB_URLS.split(",")) {
      const trimmed = part.trim();
      if (trimmed) urls.push(trimmed);
    }
  }
  for (let i = 1; i <= 8; i++) {
    const val = (process.env[`PRICE_DB_URL_${i}`] || "").trim();
    if (val && !urls.includes(val)) urls.push(val);
  }
  return urls;
}

const shardUrls = collectShardUrls();

const shardPools: pg.Pool[] = shardUrls.map((connectionString, idx) => {
  const p = new pg.Pool({
    connectionString,
    max: 10,
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 5000,
    statement_timeout: statementTimeout,
  });
  p.on("error", (err) => {
    console.error(`[Price Shard ${idx + 1} Pool Error]:`, err.message);
  });
  return p;
});

/**
 * Returns the pg.Pool responsible for storing/reading `price_history` for `companyId`.
 * Falls back to the primary `pool` when no `PRICE_DB_URL_*` shards are configured.
 */
export function getPricePool(companyId: number): pg.Pool {
  if (shardPools.length === 0) return pool;
  const idx = Math.abs(Math.trunc(companyId)) % shardPools.length;
  return shardPools[idx]!;
}

export function getPriceShardCount(): number {
  return shardPools.length;
}

export function getAllPricePools(): pg.Pool[] {
  return shardPools.length > 0 ? shardPools : [pool];
}
