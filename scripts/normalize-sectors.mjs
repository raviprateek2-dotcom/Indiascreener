import { createRequire } from "node:module";
import path from "node:path";

const require = createRequire(path.resolve("package.json"));
require("dotenv").config();
require("dotenv").config({ path: ".env.local", override: true });
const pg = require("pg");

const { resolveCanonicalSector } =
  await import("../src/screener/analytics/sectors.ts");

const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });
const { rows } = await pool.query(`SELECT id, sector, industry FROM companies`);

const updatesBySector = new Map();
for (const r of rows) {
  const canonical = resolveCanonicalSector(r.sector, r.industry);
  if (canonical !== r.sector) {
    if (!updatesBySector.has(canonical)) updatesBySector.set(canonical, []);
    updatesBySector.get(canonical).push(r.id);
  }
}

let updated = 0;
for (const [canonical, ids] of updatesBySector.entries()) {
  await pool.query(
    `UPDATE companies SET sector = $1 WHERE id = ANY($2::int[])`,
    [canonical, ids],
  );
  updated += ids.length;
}

const after = await pool.query(
  `SELECT sector, COUNT(*)::int AS cnt FROM companies GROUP BY sector ORDER BY cnt DESC`,
);
console.log(`Normalized ${updated} companies. New sector distribution:`);
console.log(after.rows);
await pool.end();
