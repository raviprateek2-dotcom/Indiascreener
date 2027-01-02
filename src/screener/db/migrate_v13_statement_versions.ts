import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { pool } from "./pool.js";

export async function migrateStatementVersions() {
  const sql = readFileSync(
    new URL("./financial_statement_versions.sql", import.meta.url),
    "utf8",
  );
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await client.query("SET LOCAL lock_timeout = '3s'");
    // Owner-only baseline history can scan the full statements ledger. Keep
    // this bounded migration budget separate from interactive API queries.
    await client.query("SET LOCAL statement_timeout = '120s'");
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
  migrateStatementVersions()
    .then(() => pool.end())
    .catch((err) => {
      console.error(
        "[V13 Migration] failed:",
        err instanceof Error ? err.message : "unknown error",
      );
      process.exitCode = 1;
      return pool.end();
    });
}
