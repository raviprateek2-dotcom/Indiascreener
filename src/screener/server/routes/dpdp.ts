import { Router } from 'express';
import type { Request, Response } from 'express';
import crypto from 'crypto';
import { pool } from '../../db/pool.js';
import { logAuditEvent } from '../middleware.js';

export const dpdpRouter = Router();

async function ensureUserPlatformTables() {
  await Promise.all([
    pool.query(`
      CREATE TABLE IF NOT EXISTS user_notifications (
        id SERIAL PRIMARY KEY,
        user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        title TEXT NOT NULL,
        body TEXT NOT NULL,
        href TEXT,
        is_read BOOLEAN NOT NULL DEFAULT FALSE,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `),
    pool.query(`
      CREATE TABLE IF NOT EXISTS user_api_keys (
        id SERIAL PRIMARY KEY,
        user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        label TEXT NOT NULL,
        key_prefix TEXT NOT NULL,
        key_hash TEXT NOT NULL UNIQUE,
        last_used_at TIMESTAMPTZ,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `),
  ]);
}

/**
 * DPDP Act 2023 Compliance - Section 11: Right to Access Information about Personal Data
 * Allows the Data Principal (user) to obtain a structured portable export of all personal data,
 * watchlists, saved screens, alerts, and activity history.
 */
dpdpRouter.get('/export-data', async (req: Request, res: Response) => {
  const userId = req.user?.id;
  if (!userId) {
    return res.status(401).json({ error: 'Authentication required to export personal data.' });
  }

  const [userRes, watchlistsRes, screensRes, alertsRes, auditRes] = await Promise.all([
    pool.query(`SELECT id, email, tier, full_name, created_at FROM users WHERE id = $1`, [userId]),
    pool.query(
      `SELECT w.id, w.name, wi.company_id, wi.notes, wi.added_at
       FROM watchlists w
       LEFT JOIN watchlist_items wi ON wi.watchlist_id = w.id
       WHERE w.user_id = $1`,
      [userId]
    ),
    pool.query(
      `SELECT id, name, description, formula, columns, alerts_enabled, created_at
       FROM saved_screens
       WHERE user_id = $1`,
      [userId]
    ),
    pool.query(`SELECT * FROM screen_alerts WHERE user_id = $1`, [userId]),
    pool.query(
      `SELECT action, resource_type, ip_address, timestamp
       FROM audit_logs
       WHERE user_id = $1
       ORDER BY timestamp DESC
       LIMIT 100`,
      [userId]
    ),
  ]);

  await logAuditEvent(userId, 'DPDP_DATA_EXPORT_REQUESTED', 'user', userId.toString(), req);

  return res.json({
    complianceNotice: 'Data Principal Export generated under Digital Personal Data Protection Act, 2023 (DPDP)',
    exportTimestamp: new Date().toISOString(),
    profile: userRes.rows[0] || null,
    watchlists: watchlistsRes.rows,
    savedScreens: screensRes.rows,
    screenAlerts: alertsRes.rows,
    recentActivity: auditRes.rows,
  });
});

/**
 * DPDP Act 2023 Compliance - Section 12: Right to Correction and Erasure of Personal Data
 * Allows the Data Principal to delete their account and personal information.
 */
dpdpRouter.post('/delete-account', async (req: Request, res: Response) => {
  const userId = req.user?.id;
  if (!userId) {
    return res.status(401).json({ error: 'Authentication required to exercise DPDP erasure right.' });
  }

  await logAuditEvent(userId, 'DPDP_ACCOUNT_ERASURE_INITIATED', 'user', userId.toString(), req);

  // Cascades and deletes watchlists, saved screens, alerts
  await pool.query(`DELETE FROM users WHERE id = $1`, [userId]);

  return res.json({
    success: true,
    message: 'Your personal data and account have been permanently erased in compliance with DPDP Act, 2023.',
  });
});

dpdpRouter.get('/notifications', async (req: Request, res: Response) => {
  const userId = req.user?.id;
  if (!userId) return res.status(401).json({ error: 'Authentication required.' });
  await ensureUserPlatformTables();
  const { rows } = await pool.query(
    `SELECT id, title, body, href, is_read, created_at
     FROM user_notifications
     WHERE user_id = $1
     ORDER BY created_at DESC
     LIMIT 30`,
    [userId],
  );
  const unreadCount = rows.filter((r) => !r.is_read).length;
  return res.json({ notifications: rows, unreadCount });
});

dpdpRouter.post('/notifications/read', async (req: Request, res: Response) => {
  const userId = req.user?.id;
  if (!userId) return res.status(401).json({ error: 'Authentication required.' });
  await ensureUserPlatformTables();
  await pool.query(`UPDATE user_notifications SET is_read = TRUE WHERE user_id = $1 AND is_read = FALSE`, [userId]);
  return res.json({ ok: true });
});

dpdpRouter.get('/api-keys', async (req: Request, res: Response) => {
  const userId = req.user?.id;
  if (!userId) return res.status(401).json({ error: 'Authentication required.' });
  await ensureUserPlatformTables();
  const { rows } = await pool.query(
    `SELECT id, label, key_prefix, last_used_at, created_at
     FROM user_api_keys
     WHERE user_id = $1
     ORDER BY created_at DESC`,
    [userId],
  );
  return res.json({ keys: rows });
});

dpdpRouter.post('/api-keys', async (req: Request, res: Response) => {
  const userId = req.user?.id;
  if (!userId) return res.status(401).json({ error: 'Authentication required.' });
  await ensureUserPlatformTables();
  const label = String(req.body?.label || 'Quant API Key').trim().slice(0, 60);
  if (!label) return res.status(400).json({ error: 'Key label is required.' });

  const existingCount = await pool.query<{ cnt: string }>(
    `SELECT COUNT(*)::text AS cnt FROM user_api_keys WHERE user_id = $1`,
    [userId],
  );
  if (parseInt(existingCount.rows[0]?.cnt || '0', 10) >= 5) {
    return res.status(400).json({ error: 'Maximum 5 active API keys per account.' });
  }

  const rawKey = `indis_live_${crypto.randomBytes(18).toString('hex')}`;
  const keyPrefix = rawKey.slice(0, 18);
  const keyHash = crypto.createHash('sha256').update(rawKey).digest('hex');

  const inserted = await pool.query(
    `INSERT INTO user_api_keys (user_id, label, key_prefix, key_hash)
     VALUES ($1, $2, $3, $4)
     RETURNING id, label, key_prefix, created_at`,
    [userId, label, keyPrefix, keyHash],
  );

  await logAuditEvent(userId, 'API_KEY_CREATED', 'api_key', String(inserted.rows[0].id), req);
  return res.status(201).json({ key: inserted.rows[0], rawKey });
});

dpdpRouter.delete('/api-keys/:id', async (req: Request, res: Response) => {
  const userId = req.user?.id;
  if (!userId) return res.status(401).json({ error: 'Authentication required.' });
  await ensureUserPlatformTables();
  const id = parseInt(String(req.params.id || ''), 10);
  if (!Number.isFinite(id) || id <= 0) return res.status(400).json({ error: 'Invalid key ID.' });

  const del = await pool.query(
    `DELETE FROM user_api_keys WHERE id = $1 AND user_id = $2 RETURNING id`,
    [id, userId],
  );
  if (del.rows.length === 0) return res.status(404).json({ error: 'API key not found.' });
  await logAuditEvent(userId, 'API_KEY_REVOKED', 'api_key', String(id), req);
  return res.json({ deleted: true });
});
