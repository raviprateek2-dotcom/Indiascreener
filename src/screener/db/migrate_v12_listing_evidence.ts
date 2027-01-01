import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { pool } from "./pool.js";

export async function migrateListingEvidence() {
  const sql = readFileSync(
    new URL("./company_listing_evidence.sql", import.meta.url),
    "utf8",
  );
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await client.query("SET LOCAL lock_timeout = '3s'");
    await client.query(sql);
    await client.query("COMMIT");
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  migrateListingEvidence()
    .then(() => pool.end())
    .catch((err) => {
      console.error(
        "[V12 Migration] failed:",
        err instanceof Error ? err.message : "unknown error",
      );
      process.exitCode = 1;
      return pool.end();
    });
}
