import { randomBytes } from "node:crypto";
import { Router } from "express";
import { getMcpUsage } from "../../cache/mcpRedis.js";
import type { McpPrincipal } from "../../domain/mcpPolicy.js";
import { pool } from "../../db/pool.js";
import { hashMcpToken, MCP_TOKEN_PREFIX } from "../../domain/mcpPolicy.js";

interface TokenRow extends McpPrincipal {
  token_prefix: string;
  label: string;
  created_at: string;
  expires_at: string;
}

const DEFAULT_TOKEN_EXPIRY_DAYS = 90;
const MAX_TOKEN_EXPIRY_DAYS = 365;

export const mcpTokensRouter = Router();

mcpTokensRouter.use((req, res, next) => {
  res.set("Cache-Control", "no-store");
  if (req.authMethod !== "session" || !req.user) {
    return res.status(401).json({ error: "Sign in to manage MCP tokens." });
  }
  return next();
});

mcpTokensRouter.get("/", async (req, res) => {
  const { rows } = await pool.query<TokenRow>(
    `
    SELECT t.id, t.token_prefix, t.label, t.created_at::text AS created_at, t.expires_at::text AS expires_at, t.user_id AS "userId", u.tier
    FROM mcp_tokens t JOIN users u ON u.id = t.user_id
    WHERE t.user_id = $1 AND t.revoked_at IS NULL AND t.expires_at > NOW()
    ORDER BY t.id DESC
  `,
    [req.user!.id],
  );
  const tokens = await Promise.all(
    rows.map(async (row) => ({
      id: row.id,
      label: row.label,
      prefix: row.token_prefix,
      createdAt: row.created_at,
      expiresAt: row.expires_at,
      usage: await getMcpUsage(row).catch(() => null),
    })),
  );
  return res.json({ tokens });
});

mcpTokensRouter.post("/", async (req, res) => {
  const label =
    typeof req.body?.label === "string" ? req.body.label.trim() : "";
  if (!label || label.length > 100) {
    return res
      .status(400)
      .json({ error: "Enter a label between 1 and 100 characters." });
  }
  const rawExpiryDays = req.body?.expiresInDays;
  const expiresInDays =
    rawExpiryDays === undefined
      ? DEFAULT_TOKEN_EXPIRY_DAYS
      : Number(rawExpiryDays);
  if (
    !Number.isInteger(expiresInDays) ||
    expiresInDays < 1 ||
    expiresInDays > MAX_TOKEN_EXPIRY_DAYS
  ) {
    return res.status(400).json({
      error: `expiresInDays must be an integer between 1 and ${MAX_TOKEN_EXPIRY_DAYS}.`,
    });
  }
  const token = MCP_TOKEN_PREFIX + randomBytes(32).toString("base64url");
  const client = await pool.connect();
  let broken = false;
  try {
    await client.query("BEGIN");
    const owner = await client.query(
      "SELECT id FROM users WHERE id = $1 FOR UPDATE",
      [req.user!.id],
    );
    if (!owner.rowCount) {
      await client.query("ROLLBACK");
      return res.status(401).json({ error: "Account unavailable." });
    }
    const inserted = await client.query<{ id: number; expires_at: string }>(
      `
      INSERT INTO mcp_tokens (user_id, token_hash, token_prefix, label, expires_at)
      SELECT $1, $2, $3, $4, NOW() + make_interval(days => $5::int)
      WHERE (SELECT count(*) FROM mcp_tokens WHERE user_id = $1 AND revoked_at IS NULL AND expires_at > NOW()) < 5
      RETURNING id, expires_at::text AS expires_at
    `,
      [
        req.user!.id,
        hashMcpToken(token),
        token.slice(0, 18),
        label,
        expiresInDays,
      ],
    );
    await client.query("COMMIT");
    if (inserted.rowCount === 0) {
      return res.status(409).json({
        error:
          "Revoke a token before creating another. The active token limit is five.",
      });
    }
    return res.status(201).json({
      token,
      id: inserted.rows[0]!.id,
      expiresAt: inserted.rows[0]!.expires_at,
    });
  } catch (error) {
    try {
      await client.query("ROLLBACK");
    } catch {
      broken = true;
    }
    throw error;
  } finally {
    client.release(broken);
  }
});

mcpTokensRouter.delete("/:id", async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isSafeInteger(id) || id < 1 || id > 2147483647)
    return res.sendStatus(404);
  const updated = await pool.query(
    `
    UPDATE mcp_tokens SET revoked_at = NOW()
    WHERE id = $1 AND user_id = $2 AND revoked_at IS NULL
  `,
    [id, req.user!.id],
  );
  return res.sendStatus(updated.rowCount === 1 ? 204 : 404);
});
