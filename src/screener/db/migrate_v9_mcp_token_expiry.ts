import { fileURLToPath } from "node:url";
import { pool } from "./pool.js";

export async function migrateV9McpTokenExpiry(): Promise<void> {
  await pool.query(`
    ALTER TABLE mcp_tokens
      ADD COLUMN IF NOT EXISTS expires_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() + INTERVAL '90 days');
    CREATE INDEX IF NOT EXISTS idx_mcp_tokens_active_expiry
      ON mcp_tokens(user_id, revoked_at, expires_at);
  `);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  migrateV9McpTokenExpiry()
    .then(() => {
      console.log(
        "[Migration V9]: Applied mcp_tokens.expires_at column and index.",
      );
      process.exit(0);
    })
    .catch((err) => {
      console.error("[Migration V9 Error]:", err);
      process.exit(1);
    });
}
