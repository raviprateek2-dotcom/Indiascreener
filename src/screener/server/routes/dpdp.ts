import { Router } from 'express';
import type { Request, Response } from 'express';
import { pool } from '../../db/pool.js';
import { logAuditEvent } from '../middleware.js';

export const dpdpRouter = Router();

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
