import fs from "node:fs";
import { fileURLToPath } from "node:url";
import { pool } from "./pool.js";

export async function migrateV11SharePrecision(): Promise<void> {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await client.query(
      fs.readFileSync(
        new URL("./share_precision.sql", import.meta.url),
        "utf8",
      ),
    );
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  migrateV11SharePrecision()
    .then(() => {
      console.log(
        "[Migration V11]: Exact share precision and filing evidence columns ready.",
      );
      return pool.end();
    })
    .catch(async (error) => {
      console.error("[Migration V11]:", error);
      await pool.end();
      process.exitCode = 1;
    });
}
