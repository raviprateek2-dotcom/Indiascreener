import fs from "node:fs";
import { fileURLToPath } from "node:url";
import { pool } from "./pool.js";

export async function migrateV10RuntimeSchema(): Promise<void> {
  const sql = fs.readFileSync(
    new URL("./runtime_schema.sql", import.meta.url),
    "utf8",
  );
  await pool.query(sql);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  migrateV10RuntimeSchema()
    .then(() => {
      console.log(
        "[Migration V10]: Runtime schema and restricted refresh capability ready.",
      );
      process.exit(0);
    })
    .catch((err) => {
      console.error("[Migration V10 Error]:", err);
      process.exit(1);
    });
}
