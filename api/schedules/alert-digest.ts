import { handleSchedule } from '@vercel/schedules';
import { pool } from '../../src/screener/db/pool.js';
import { compileFormulaToSQL } from '../../src/screener/formula/compiler.js';
import { evaluateBroaderAlertsForUser } from '../../src/screener/application/broaderAlerts.js';
import { trackScheduledJob } from '../../src/screener/analytics/scheduledJob.js';
import { reserveScreenDigest } from '../../src/screener/application/screenDigest.js';
import { boundedFetch } from '../../src/screener/ingestion/boundedFetch.js';

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]!);
}

async function sendResendEmail(to: string, subject: string, html: string, idempotencyKey?: string): Promise<boolean> {
  const key = process.env.RESEND_API_KEY;
  if (!key) return false;
  const from = process.env.ALERT_FROM_EMAIL || 'IndiScreener Alerts <alerts@indiscreener.in>';
  const res = await boundedFetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${key}`,
      'Content-Type': 'application/json',
      ...(idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : {}),
    },
    body: JSON.stringify({ from, to: [to], subject, html }),
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) return false;
  const receipt: unknown = await res.json().catch(() => null);
  return typeof receipt === 'object' && receipt !== null && 'id' in receipt &&
    typeof receipt.id === 'string' && receipt.id.trim().length > 0;
}

export const POST = handleSchedule(metadata => trackScheduledJob(
  'alert-digest', metadata,
  ['user_notifications'],
  async () => {
    const screensRes = await pool.query<{
      id: number;
      user_id: number | null;
      name: string;
      formula: string;
      email: string | null;
      digest_opt_out: boolean | null;
    }>(
      `SELECT s.id, s.user_id, s.name, s.formula, u.email, COALESCE(p.digest_opt_out, FALSE) AS digest_opt_out
       FROM saved_screens s
       LEFT JOIN users u ON u.id = s.user_id
       LEFT JOIN user_alert_preferences p ON p.user_id = s.user_id
       WHERE s.alerts_enabled = TRUE
       ORDER BY s.id ASC
       LIMIT 50`,
    );

    let evaluated = 0;
    let totalMatches = 0;
    let emailed = 0;
    let emailUnconfirmed = 0;
    let reservedNotifications = 0;
    let skippedOptOut = 0;
    let failed = 0;

    for (const screen of screensRes.rows) {
      if (screen.digest_opt_out) {
        skippedOptOut++;
        continue;
      }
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
          const reservation = await reserveScreenDigest({
            userId: screen.user_id, screenId: screen.id, scheduledAt: metadata.scheduledAt, title, body,
          });
          if (!reservation.inserted) {
            // A previous in-app reservation proves neither provider acceptance
            // nor delivery. Never send again without a durable delivery claim.
            if (screen.email) emailUnconfirmed++;
            continue;
          }
          reservedNotifications++;
          if (screen.email) {
            const sent = await sendResendEmail(
              screen.email,
              `[IndiScreener] ${title}`,
              `<p><strong>${escapeHtml(title)}</strong></p><p>${escapeHtml(body)}</p><p>Educational screening alert only — non-advisory under SEBI regulations.</p>`,
              reservation.emailIdempotencyKey,
            ).catch(() => false);
            if (sent) emailed++;
            else emailUnconfirmed++;
          }
        }
      } catch (err) {
        failed++;
        console.warn(`[Alert Digest] Failed evaluating screenId=${screen.id}:`, err);
      }
    }

    const watchlistUsersRes = await pool.query<{ user_id: number }>(
      `SELECT DISTINCT w.user_id
       FROM watchlists w
       LEFT JOIN user_alert_preferences p ON p.user_id = w.user_id
       WHERE COALESCE(p.digest_opt_out, FALSE) = FALSE
       ORDER BY w.user_id ASC
       LIMIT 200`,
    ).catch(() => {
      failed++;
      return { rows: [] };
    });

    let broaderInserted = 0;
    for (const row of watchlistUsersRes.rows) {
      try {
        const res = await evaluateBroaderAlertsForUser(row.user_id);
        broaderInserted += res.inserted;
      } catch (err) {
        failed++;
        console.warn(`[Alert Digest] Failed broader alerts for userId=${row.user_id}:`, err);
      }
    }

    const outcome = failed > 0 || emailUnconfirmed > 0 ? 'PARTIAL'
      : reservedNotifications === 0 && broaderInserted === 0 ? 'SKIPPED' : 'SUCCEEDED';
    return {
      outcome,
      summary: `Evaluated=${evaluated}/${screensRes.rows.length}, skipped opt-out=${skippedOptOut}, matches=${totalMatches}, notifications=${reservedNotifications}, provider accepted=${emailed}, email unconfirmed=${emailUnconfirmed}, broader=${broaderInserted}, failures=${failed}`,
      feedOutcomes: {
        user_notifications: failed > 0 ? 'PARTIAL' : reservedNotifications + broaderInserted > 0 ? 'SUCCEEDED' : 'SKIPPED',
        email: emailUnconfirmed > 0 ? 'PARTIAL' : emailed > 0 ? 'SUCCEEDED' : 'SKIPPED',
      },
    };
  },
));
