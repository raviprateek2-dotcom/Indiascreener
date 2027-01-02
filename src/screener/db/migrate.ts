import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { pool } from "./pool.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export async function migrateUp(): Promise<void> {
  const sql = [
    "schema.sql",
    "filing_identity.sql",
    "company_listing_evidence.sql",
    "financial_statement_versions.sql",
    "financial_cash_flow_periods.sql",
    "mcp_tokens.sql",
    "mcp_filing_chunks.sql",
    "runtime_schema.sql",
  ]
    .map((file) => fs.readFileSync(path.join(__dirname, file), "utf8"))
    .join("\n");
  console.log("[Migration UP]: Executing schema.sql...");
  await pool.query(sql);
  console.log("[Migration UP]: Successfully applied DDL & Materialized Views.");
}

export async function migrateDown(): Promise<void> {
  const downPath = path.join(__dirname, "down.sql");
  const sql = fs.readFileSync(downPath, "utf8");
  console.log("[Migration DOWN]: Executing down.sql...");
  await pool.query(sql);
  console.log("[Migration DOWN]: Successfully dropped all tables and views.");
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const isDown = process.argv.includes("--down");
  const action = isDown ? migrateDown() : migrateUp();
  action
    .then(() => process.exit(0))
    .catch((err) => {
      console.error("[Migration Error]:", err);
      process.exit(1);
    });
}
