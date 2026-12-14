import { Router } from 'express';
import { z } from 'zod';
import { pool } from '../../db/pool.js';
import { resolveConfiguredOAuthIssuer } from '../mcpOAuth.js';

const LinkBody = z.object({
  subject: z.string().regex(/^user_[A-Za-z0-9]+$/),
});

async function ensureOAuthLinksTable() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS mcp_oauth_links (
      id SERIAL PRIMARY KEY,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      issuer TEXT NOT NULL,
      subject TEXT NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      revoked_at TIMESTAMPTZ,
      UNIQUE (issuer, subject)
    )
  `);
}

export const mcpOAuthLinksRouter = Router();

mcpOAuthLinksRouter.use((req, res, next) => {
  res.set('Cache-Control', 'no-store');
  if (req.authMethod !== 'session' || !req.user) {
    return res.status(401).json({ error: 'Sign in to manage MCP OAuth links.' });
  }
  return next();
});

mcpOAuthLinksRouter.get('/', async (req, res) => {
  try {
    await ensureOAuthLinksTable();
    const { rows } = await pool.query<{ id: number; issuer: string; subject: string; created_at: string }>(
      `SELECT id, issuer, subject, created_at::text AS created_at
       FROM mcp_oauth_links
       WHERE user_id = $1 AND revoked_at IS NULL
       ORDER BY id DESC`,
      [req.user!.id],
    );
    return res.json({ links: rows });
  } catch {
    return res.status(503).json({ error: 'Unable to load MCP OAuth links.' });
  }
});

mcpOAuthLinksRouter.post('/link', async (req, res) => {
  let issuerUrl: URL | null = null;
  try {
    issuerUrl = resolveConfiguredOAuthIssuer();
  } catch {
    return res.status(503).json({ error: 'MCP OAuth is misconfigured.' });
  }
  if (!issuerUrl) {
    return res.status(503).json({ error: 'MCP OAuth is not enabled on this deployment.' });
  }
  const parsed = LinkBody.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Provide a valid WorkOS user subject (user_...).' });
  }
  const { subject } = parsed.data;
  await ensureOAuthLinksTable();
  const existing = await pool.query<{ id: number; user_id: number; revoked_at: string | null }>(
    `SELECT id, user_id, revoked_at::text AS revoked_at FROM mcp_oauth_links WHERE issuer = $1 AND subject = $2`,
    [issuerUrl.origin, subject],
  );
  if (existing.rows[0]) {
    const row = existing.rows[0];
    if (row.user_id !== req.user!.id && !row.revoked_at) {
      return res.status(409).json({ error: 'That WorkOS subject is already linked to another account.' });
    }
    if (row.user_id === req.user!.id) {
      await pool.query(`UPDATE mcp_oauth_links SET revoked_at = NULL WHERE id = $1`, [row.id]);
      return res.status(200).json({ id: row.id, issuer: issuerUrl.origin, subject });
    }
    return res.status(409).json({ error: 'That WorkOS subject cannot be reassigned.' });
  }
  const inserted = await pool.query<{ id: number }>(
    `INSERT INTO mcp_oauth_links (user_id, issuer, subject) VALUES ($1, $2, $3) RETURNING id`,
    [req.user!.id, issuerUrl.origin, subject],
  );
  return res.status(201).json({ id: inserted.rows[0]!.id, issuer: issuerUrl.origin, subject });
});

mcpOAuthLinksRouter.delete('/:id', async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isSafeInteger(id) || id < 1 || id > 2_147_483_647) return res.sendStatus(404);
  await ensureOAuthLinksTable();
  const updated = await pool.query(
    `UPDATE mcp_oauth_links SET revoked_at = NOW() WHERE id = $1 AND user_id = $2 AND revoked_at IS NULL`,
    [id, req.user!.id],
  );
  return res.sendStatus(updated.rowCount ? 204 : 404);
});
