import { pool } from "../db/pool.js";

export interface AlertPreferences {
  filingAlerts: boolean;
  corporateActionAlerts: boolean;
  newsAlerts: boolean;
  digestOptOut: boolean;
}

export async function getAlertPreferences(
  userId: number,
): Promise<AlertPreferences> {
  const res = await pool
    .query<{
      filing_alerts: boolean;
      corporate_action_alerts: boolean;
      news_alerts: boolean;
      digest_opt_out: boolean;
    }>(
      `SELECT filing_alerts, corporate_action_alerts, news_alerts, digest_opt_out
     FROM user_alert_preferences
     WHERE user_id = $1`,
      [userId],
    )
    .catch(() => ({ rows: [] }));

  const row = res.rows[0];
  if (!row) {
    return {
      filingAlerts: true,
      corporateActionAlerts: true,
      newsAlerts: true,
      digestOptOut: false,
    };
  }
  return {
    filingAlerts: row.filing_alerts,
    corporateActionAlerts: row.corporate_action_alerts,
    newsAlerts: row.news_alerts,
    digestOptOut: row.digest_opt_out,
  };
}

export async function updateAlertPreferences(
  userId: number,
  prefs: Partial<AlertPreferences>,
): Promise<AlertPreferences> {
  const current = await getAlertPreferences(userId);
  const next: AlertPreferences = {
    filingAlerts: prefs.filingAlerts ?? current.filingAlerts,
    corporateActionAlerts:
      prefs.corporateActionAlerts ?? current.corporateActionAlerts,
    newsAlerts: prefs.newsAlerts ?? current.newsAlerts,
    digestOptOut: prefs.digestOptOut ?? current.digestOptOut,
  };

  await pool.query(
    `INSERT INTO user_alert_preferences (user_id, filing_alerts, corporate_action_alerts, news_alerts, digest_opt_out, updated_at)
     VALUES ($1, $2, $3, $4, $5, NOW())
     ON CONFLICT (user_id) DO UPDATE SET
       filing_alerts = EXCLUDED.filing_alerts,
       corporate_action_alerts = EXCLUDED.corporate_action_alerts,
       news_alerts = EXCLUDED.news_alerts,
       digest_opt_out = EXCLUDED.digest_opt_out,
       updated_at = NOW()`,
    [
      userId,
      next.filingAlerts,
      next.corporateActionAlerts,
      next.newsAlerts,
      next.digestOptOut,
    ],
  );
  return next;
}

export async function unsubscribeAllAlerts(
  userId: number,
): Promise<AlertPreferences> {
  const updated = await updateAlertPreferences(userId, {
    filingAlerts: false,
    corporateActionAlerts: false,
    newsAlerts: false,
    digestOptOut: true,
  });
  await pool
    .query(
      `UPDATE saved_screens SET alerts_enabled = FALSE WHERE user_id = $1`,
      [userId],
    )
    .catch(() => {});
  return updated;
}

export async function evaluateBroaderAlertsForUser(userId: number): Promise<{
  inserted: number;
  skippedOptOut: boolean;
}> {
  const prefs = await getAlertPreferences(userId);
  if (prefs.digestOptOut) {
    return { inserted: 0, skippedOptOut: true };
  }

  let inserted = 0;

  if (prefs.filingAlerts) {
    const filings = await pool
      .query<{ id: number; symbol: string; title: string; date: string }>(
        `SELECT DISTINCT df.id, c.symbol, df.title, df.date::text AS date_str
       FROM watchlists w
       JOIN watchlist_items wi ON wi.watchlist_id = w.id
       JOIN companies c ON c.id = wi.company_id
       JOIN documents_and_filings df ON df.company_id = c.id
       WHERE w.user_id = $1
       ORDER BY date_str DESC, df.id DESC
       LIMIT 5`,
        [userId],
      )
      .catch(() => ({ rows: [] }));

    for (const f of filings.rows) {
      const dedupKey = `filing:${f.id}`;
      const r = await pool.query(
        `INSERT INTO user_notifications (user_id, title, body, href, dedup_key)
         VALUES ($1, $2, $3, $4, $5)
         ON CONFLICT (user_id, dedup_key) WHERE dedup_key IS NOT NULL DO NOTHING
         RETURNING id`,
        [
          userId,
          `${f.symbol} filing (${(f as { date_str?: string }).date_str ?? f.date})`,
          f.title,
          `/company/${f.symbol}`,
          dedupKey,
        ],
      );
      if (r.rowCount && r.rowCount > 0) inserted += r.rowCount;
    }
  }

  if (prefs.corporateActionAlerts) {
    const actions = await pool
      .query<{
        id: number;
        symbol: string;
        action_type: string;
        ex_date: string;
        description: string | null;
      }>(
        `SELECT DISTINCT ca.id, c.symbol, ca.action_type, ca.ex_date::text AS ex_date_str, ca.description
       FROM watchlists w
       JOIN watchlist_items wi ON wi.watchlist_id = w.id
       JOIN companies c ON c.id = wi.company_id
       JOIN corporate_actions ca ON ca.company_id = c.id
       WHERE w.user_id = $1
       ORDER BY ex_date_str DESC, ca.id DESC
       LIMIT 5`,
        [userId],
      )
      .catch(() => ({ rows: [] }));

    for (const ca of actions.rows) {
      const dedupKey = `corp_action:${ca.id}`;
      const r = await pool.query(
        `INSERT INTO user_notifications (user_id, title, body, href, dedup_key)
         VALUES ($1, $2, $3, $4, $5)
         ON CONFLICT (user_id, dedup_key) WHERE dedup_key IS NOT NULL DO NOTHING
         RETURNING id`,
        [
          userId,
          `${ca.symbol} ${ca.action_type} (${(ca as { ex_date_str?: string }).ex_date_str ?? ca.ex_date})`,
          ca.description || `${ca.action_type} scheduled`,
          `/company/${ca.symbol}`,
          dedupKey,
        ],
      );
      if (r.rowCount && r.rowCount > 0) inserted += r.rowCount;
    }
  }

  return { inserted, skippedOptOut: false };
}
