import { Router } from 'express';
import type { Request, Response } from 'express';
import crypto from 'crypto';
import { pool } from '../../db/pool.js';
import { deleteUserResearchThreads } from '../../application/researchChat.js';
import { logAuditEvent } from '../middleware.js';

export const dpdpRouter = Router();

let userPlatformTablesPromise: Promise<void> | null = null;

async function ensureUserPlatformTables() {
  if (!userPlatformTablesPromise) {
    userPlatformTablesPromise = (async () => {
      await pool.query(`
        CREATE TABLE IF NOT EXISTS user_notifications (
          id SERIAL PRIMARY KEY,
          user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
          title TEXT NOT NULL,
          body TEXT NOT NULL,
          href TEXT,
          is_read BOOLEAN NOT NULL DEFAULT FALSE,
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );
        CREATE TABLE IF NOT EXISTS user_api_keys (
          id SERIAL PRIMARY KEY,
          user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
          label TEXT NOT NULL,
          key_prefix TEXT NOT NULL,
          key_hash TEXT NOT NULL UNIQUE,
          last_used_at TIMESTAMPTZ,
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );
        CREATE TABLE IF NOT EXISTS user_preferences (
          user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
          audience_mode TEXT NOT NULL DEFAULT 'mature_investor',
          default_capital_inr NUMERIC NOT NULL DEFAULT 500000,
          risk_per_trade_pct NUMERIC NOT NULL DEFAULT 1.0,
          max_position_pct NUMERIC NOT NULL DEFAULT 5.0,
          exit_rules JSONB NOT NULL DEFAULT '{"maxPe":60,"minRoe":5,"maxWeightPct":10,"alertDigest":true}'::jsonb,
          updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );
      `);
    })().catch((err) => {
      userPlatformTablesPromise = null;
      throw err;
    });
  }
  return userPlatformTablesPromise;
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

  await ensureUserPlatformTables();

  const [userRes, watchlistsRes, screensRes, alertsRes, auditRes, prefsRes, apiKeysRes, notifRes] = await Promise.all([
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
       LIMIT 1001`,
      [userId]
    ),
    pool.query(
      `SELECT audience_mode, default_capital_inr, risk_per_trade_pct, max_position_pct, exit_rules, updated_at
       FROM user_preferences
       WHERE user_id = $1`,
      [userId]
    ),
    pool.query(
      `SELECT id, label, key_prefix, last_used_at, created_at
       FROM user_api_keys
       WHERE user_id = $1
       ORDER BY created_at DESC`,
      [userId]
    ),
    pool.query(
      `SELECT id, title, body, href, is_read, created_at
       FROM user_notifications
       WHERE user_id = $1
       ORDER BY created_at DESC
       LIMIT 200`,
      [userId]
    ),
  ]);

  await logAuditEvent(userId, 'DPDP_DATA_EXPORT_REQUESTED', 'user', userId.toString(), req);

  const auditLogTruncated = auditRes.rows.length > 1000;
  const recentActivity = auditLogTruncated ? auditRes.rows.slice(0, 1000) : auditRes.rows;

  return res.json({
    complianceNotice: 'Data Principal Export generated under Digital Personal Data Protection Act, 2023 (DPDP)',
    exportTimestamp: new Date().toISOString(),
    profile: userRes.rows[0] || null,
    preferences: prefsRes.rows[0] || null,
    apiKeys: apiKeysRes.rows,
    notifications: notifRes.rows,
    watchlists: watchlistsRes.rows,
    savedScreens: screensRes.rows,
    screenAlerts: alertsRes.rows,
    recentActivity,
    auditLogTruncated,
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

  await deleteUserResearchThreads(userId);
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

const ALLOWED_AUDIENCE_MODES = new Set(['first_time', 'mf_migrator', 'mature_investor', 'mature_trader']);
const DEFAULT_EXIT_RULES = { maxPe: 60, minRoe: 5, maxWeightPct: 10, alertDigest: true };

dpdpRouter.get('/preferences', async (req: Request, res: Response) => {
  const userId = req.user?.id;
  if (!userId) return res.status(401).json({ error: 'Authentication required.' });
  await ensureUserPlatformTables();
  const { rows } = await pool.query(
    `SELECT audience_mode, default_capital_inr, risk_per_trade_pct, max_position_pct, exit_rules, updated_at
     FROM user_preferences WHERE user_id = $1`,
    [userId],
  );
  const row = rows[0];
  return res.json({
    audienceMode: row?.audience_mode || 'mature_investor',
    defaultCapitalInr: Number(row?.default_capital_inr ?? 500000),
    riskPerTradePct: Number(row?.risk_per_trade_pct ?? 1.0),
    maxPositionPct: Number(row?.max_position_pct ?? 5.0),
    exitRules: { ...DEFAULT_EXIT_RULES, ...(row?.exit_rules || {}) },
    updatedAt: row?.updated_at || null,
  });
});

dpdpRouter.put('/preferences', async (req: Request, res: Response) => {
  const userId = req.user?.id;
  if (!userId) return res.status(401).json({ error: 'Authentication required.' });
  await ensureUserPlatformTables();

  const rawMode = String(req.body?.audienceMode || 'mature_investor');
  const audienceMode = ALLOWED_AUDIENCE_MODES.has(rawMode) ? rawMode : 'mature_investor';
  const capital = Math.min(1_000_000_000, Math.max(10_000, Number(req.body?.defaultCapitalInr) || 500_000));
  const riskPct = Math.min(10, Math.max(0.1, Number(req.body?.riskPerTradePct) || 1.0));
  const maxPosPct = Math.min(25, Math.max(1, Number(req.body?.maxPositionPct) || 5.0));
  const rawExit = req.body?.exitRules && typeof req.body.exitRules === 'object' ? req.body.exitRules : {};
  const exitRules = {
    maxPe: Math.min(200, Math.max(5, Number(rawExit.maxPe) || 60)),
    minRoe: Math.min(50, Math.max(-20, Number(rawExit.minRoe) || 5)),
    maxWeightPct: Math.min(50, Math.max(2, Number(rawExit.maxWeightPct) || 10)),
    alertDigest: rawExit.alertDigest !== false,
  };

  await pool.query(
    `INSERT INTO user_preferences (user_id, audience_mode, default_capital_inr, risk_per_trade_pct, max_position_pct, exit_rules, updated_at)
     VALUES ($1, $2, $3, $4, $5, $6::jsonb, NOW())
     ON CONFLICT (user_id) DO UPDATE SET
       audience_mode = EXCLUDED.audience_mode,
       default_capital_inr = EXCLUDED.default_capital_inr,
       risk_per_trade_pct = EXCLUDED.risk_per_trade_pct,
       max_position_pct = EXCLUDED.max_position_pct,
       exit_rules = EXCLUDED.exit_rules,
       updated_at = NOW()`,
    [userId, audienceMode, capital, riskPct, maxPosPct, JSON.stringify(exitRules)],
  );

  await logAuditEvent(userId, 'PREFERENCES_UPDATED', 'user_preferences', String(userId), req, { audienceMode });
  return res.json({ ok: true, audienceMode, defaultCapitalInr: capital, riskPerTradePct: riskPct, maxPositionPct: maxPosPct, exitRules });
});

dpdpRouter.post('/notifications/evaluate-exit-rules', async (req: Request, res: Response) => {
  const userId = req.user?.id;
  if (!userId) return res.status(401).json({ error: 'Authentication required.' });
  await ensureUserPlatformTables();

  const prefRes = await pool.query(`SELECT exit_rules FROM user_preferences WHERE user_id = $1`, [userId]);
  const rules = { ...DEFAULT_EXIT_RULES, ...(prefRes.rows[0]?.exit_rules || {}) };

  const holdingsRes = await pool.query(
    `SELECT c.symbol, c.name, c.current_price, mv.pe_ratio, mv.roe
     FROM watchlists w
     JOIN watchlist_items wi ON wi.watchlist_id = w.id
     JOIN companies c ON c.id = wi.company_id
     LEFT JOIN mv_company_ttm_ratios mv ON mv.company_id = c.id
     WHERE w.user_id = $1`,
    [userId],
  );

  let alertsCreated = 0;
  for (const row of holdingsRes.rows) {
    const roe = row.roe != null ? Number(row.roe) : null;
    const pe = row.pe_ratio != null ? Number(row.pe_ratio) : null;
    const breaches: string[] = [];
    if (roe !== null && roe < rules.minRoe) breaches.push(`ROE ${roe.toFixed(1)}% < ${rules.minRoe}%`);
    if (pe !== null && pe > rules.maxPe) breaches.push(`P/E ${pe.toFixed(1)} > ${rules.maxPe}`);

    if (breaches.length > 0) {
      await pool.query(
        `INSERT INTO user_notifications (user_id, title, body, href)
         VALUES ($1, $2, $3, $4)`,
        [
          userId,
          `Exit-Rule Watch: ${row.symbol}`,
          `${row.name} triggered ${breaches.join(' & ')}. Review thesis & position sizing.`,
          `/company/${row.symbol}`,
        ],
      );
      alertsCreated++;
    }
  }

  return res.json({ evaluatedCount: holdingsRes.rows.length, alertsCreated });
});
