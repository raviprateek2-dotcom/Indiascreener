import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { pool } from "./pool.js";

export async function migrateDigestEmailOutbox(): Promise<void> {
  const sql = readFileSync(
    new URL("./digest_email_outbox.sql", import.meta.url),
    "utf8",
  );
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await client.query("SET LOCAL lock_timeout = '3s'");
    await client.query("SET LOCAL statement_timeout = '120s'");
    await client.query(sql);
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK").catch(() => undefined);
    throw error;
  } finally {
    client.release();
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  migrateDigestEmailOutbox()
    .then(() => pool.end())
    .catch((error) => {
      console.error(
        "[V17 Migration] failed:",
        error instanceof Error ? error.message : "unknown error",
      );
      process.exitCode = 1;
      return pool.end();
    });
}
