import dotenv from "dotenv";
import pg from "pg";

dotenv.config();
dotenv.config({ path: ".env.local", override: true });

const primaryUrl =
  process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL;
if (!primaryUrl) throw new Error("DATABASE_URL not found");

const shardUrls = [];
if (process.env.PRICE_DB_URLS) {
  for (const s of process.env.PRICE_DB_URLS.split(",")) {
    if (s.trim()) shardUrls.push(s.trim());
  }
}
for (let i = 1; i <= 8; i++) {
  const v = (process.env[`PRICE_DB_URL_${i}`] || "").trim();
  if (v && !shardUrls.includes(v)) shardUrls.push(v);
}

if (shardUrls.length === 0) {
  console.error(
    "No PRICE_DB_URL_1..N or PRICE_DB_URLS configured. Add your new Neon project URLs to .env.local first.",
  );
  process.exit(1);
}

const primary = new pg.Pool({ connectionString: primaryUrl, max: 4 });
const shards = shardUrls.map(
  (u) => new pg.Pool({ connectionString: u, max: 4 }),
);

const SCHEMA_SQL = `
CREATE TABLE IF NOT EXISTS price_history (
  id BIGSERIAL PRIMARY KEY,
  company_id INTEGER NOT NULL,
  date DATE NOT NULL,
  open NUMERIC(12, 2) NOT NULL,
  high NUMERIC(12, 2) NOT NULL,
  low NUMERIC(12, 2) NOT NULL,
  close NUMERIC(12, 2) NOT NULL,
  volume BIGINT DEFAULT 0,
  delivery_volume BIGINT DEFAULT 0,
  delivery_percentage NUMERIC(5, 2) DEFAULT 0,
  pe_ratio NUMERIC(10, 2),
  source VARCHAR(80) NOT NULL DEFAULT 'UNKNOWN',
  as_of DATE,
  UNIQUE(company_id, date)
);
CREATE INDEX IF NOT EXISTS idx_price_history_company_date ON price_history(company_id, date DESC);
`;

console.log(
  `Initializing schema on ${shards.length} price_history shard(s)...`,
);
for (let i = 0; i < shards.length; i++) {
  await shards[i].query(SCHEMA_SQL);
  console.log(`Shard ${i + 1} schema ready.`);
}

const { rows: compIds } = await primary.query(
  "SELECT DISTINCT company_id FROM price_history ORDER BY company_id",
);
console.log(
  `Migrating price_history for ${compIds.length} companies from primary DB...`,
);

let totalCopied = 0;
for (let c = 0; c < compIds.length; c++) {
  const companyId = compIds[c].company_id;
  const target = shards[Math.abs(companyId) % shards.length];
  const { rows } = await primary.query(
    `SELECT company_id, date, open, high, low, close, volume, delivery_volume, delivery_percentage, pe_ratio,
            COALESCE(to_jsonb(price_history) ->> 'source', 'UNKNOWN') AS source,
            (to_jsonb(price_history) ->> 'as_of')::date AS as_of
     FROM price_history
     WHERE company_id = $1`,
    [companyId],
  );
  if (rows.length === 0) continue;

  const BATCH = 1000;
  for (let i = 0; i < rows.length; i += BATCH) {
    const chunk = rows.slice(i, i + BATCH);
    await target.query(
      `INSERT INTO price_history (company_id, date, open, high, low, close, volume, delivery_volume, delivery_percentage, pe_ratio, source, as_of)
       SELECT * FROM UNNEST($1::int[], $2::date[], $3::numeric[], $4::numeric[], $5::numeric[], $6::numeric[], $7::bigint[], $8::bigint[], $9::numeric[], $10::numeric[], $11::varchar[], $12::date[])
       ON CONFLICT (company_id, date) DO NOTHING`,
      [
        chunk.map((r) => r.company_id),
        chunk.map((r) => r.date),
        chunk.map((r) => r.open),
        chunk.map((r) => r.high),
        chunk.map((r) => r.low),
        chunk.map((r) => r.close),
        chunk.map((r) => r.volume ?? 0),
        chunk.map((r) => r.delivery_volume ?? 0),
        chunk.map((r) => r.delivery_percentage ?? 0),
        chunk.map((r) => r.pe_ratio ?? null),
        chunk.map((r) => r.source || "UNKNOWN"),
        chunk.map((r) => r.as_of ?? null),
      ],
    );
    totalCopied += chunk.length;
  }
  if ((c + 1) % 100 === 0 || c === compIds.length - 1) {
    console.log(
      `Copied ${c + 1}/${compIds.length} companies (${totalCopied} bars)`,
    );
  }
}

let shardTotal = 0;
for (let i = 0; i < shards.length; i++) {
  const r = await shards[i].query(
    "SELECT COUNT(*)::int AS cnt FROM price_history",
  );
  console.log(`Shard ${i + 1} row count: ${r.rows[0].cnt}`);
  shardTotal += r.rows[0].cnt;
}

const primaryCountRes = await primary.query(
  "SELECT COUNT(*)::int AS cnt FROM price_history",
);
const primaryCount = primaryCountRes.rows[0].cnt;
console.log(`Verification: primary=${primaryCount}, shards=${shardTotal}`);

if (shardTotal >= primaryCount && primaryCount > 0) {
  console.log(
    "Truncating price_history on primary DB and running VACUUM FULL to reclaim storage...",
  );
  await primary.query("TRUNCATE TABLE price_history");
  await primary.query("VACUUM FULL price_history");
  console.log("Primary DB storage reclaimed!");
} else {
  console.warn(
    "Row count mismatch or empty primary; skipping TRUNCATE on primary.",
  );
}

await primary.end();
await Promise.all(shards.map((s) => s.end()));
