import { handleSchedule } from '@vercel/schedules';
import { pool } from '../../src/screener/db/pool.js';
import { compileFormulaToSQL } from '../../src/screener/formula/compiler.js';

async function ensureNotificationsTable() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS user_notifications (
      id SERIAL PRIMARY KEY,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      body TEXT NOT NULL,
      href TEXT,
      is_read BOOLEAN NOT NULL DEFAULT FALSE,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `);
}

async function sendResendEmail(to: string, subject: string, html: string): Promise<boolean> {
  const key = process.env.RESEND_API_KEY;
  if (!key) return false;
  const from = process.env.ALERT_FROM_EMAIL || 'IndiScreener Alerts <alerts@indiscreener.in>';
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${key}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ from, to: [to], subject, html }),
  });
  return res.ok;
}

export const POST = handleSchedule(async (metadata) => {
  console.log(
    `[Vercel Schedule] ${metadata.name} run ${metadata.executionId} scheduledAt=${metadata.scheduledAt.toISOString()}`,
  );

  await ensureNotificationsTable();

  const screensRes = await pool.query<{
    id: number;
    user_id: number | null;
    name: string;
    formula: string;
    email: string | null;
  }>(
    `SELECT s.id, s.user_id, s.name, s.formula, u.email
     FROM saved_screens s
     LEFT JOIN users u ON u.id = s.user_id
     WHERE s.alerts_enabled = TRUE
     ORDER BY s.id ASC
     LIMIT 50`,
  );

  let evaluated = 0;
  let totalMatches = 0;
  let emailed = 0;

  for (const screen of screensRes.rows) {
    try {
      const compiled = compileFormulaToSQL(screen.formula, {
        limit: 5,
        offset: 0,
        sortBy: 'market_cap',
        sortOrder: 'DESC',
      });
      const [topRes, countRes] = await Promise.all([
        pool.query<{ symbol: string; name: string }>(compiled.sql, compiled.params),
        pool.query<{ total: string }>(compiled.countSql, compiled.params.slice(0, -2)),
      ]);
      const count = parseInt(countRes.rows[0]?.total || '0', 10);
      totalMatches += count;
      evaluated++;

      const topSymbols = topRes.rows.map((r) => r.symbol).join(', ');
      if (screen.user_id && count > 0) {
        const title = `Screen "${screen.name}": ${count} matching stocks`;
        const body = topSymbols ? `Top matches by market cap: ${topSymbols}.` : `${count} equities matched your formula.`;
        await pool.query(
          `INSERT INTO user_notifications (user_id, title, body, href) VALUES ($1, $2, $3, $4)`,
          [screen.user_id, title, body, `/screens/${screen.id}`],
        );
        if (screen.email) {
          const sent = await sendResendEmail(
            screen.email,
            `[IndiScreener] ${title}`,
            `<p><strong>${title}</strong></p><p>${body}</p><p>Educational screening alert only — non-advisory under SEBI regulations.</p>`,
          ).catch(() => false);
          if (sent) emailed++;
        }
      }
    } catch (err) {
      console.warn(`[Alert Digest] Failed evaluating screenId=${screen.id}:`, err);
    }
  }

  console.log(
    `[Vercel Schedule] Alert digest complete: evaluated=${evaluated}/${screensRes.rows.length}, totalMatches=${totalMatches}, emailed=${emailed}`,
  );
});
