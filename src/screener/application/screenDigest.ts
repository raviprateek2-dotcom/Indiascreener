import { pool } from '../db/pool.js';
import { indiaMarketClock } from '../ingestion/marketCalendar.js';

export function screenDigestIdentity(screenId: number, scheduledAt: Date) {
  if (!Number.isSafeInteger(screenId) || screenId <= 0 || !Number.isFinite(scheduledAt.getTime())) throw new Error('Invalid digest identity');
  const day = indiaMarketClock(scheduledAt).date;
  return { day, dedupKey: `alert-digest:${screenId}:${day}`, emailIdempotencyKey: `alert-digest-${screenId}-${day}` };
}

/** Only the transaction that inserts the notification may attempt the email. */
export async function reserveScreenDigest(input: { userId: number; screenId: number; scheduledAt: Date; title: string; body: string }) {
  const { day, dedupKey, emailIdempotencyKey } = screenDigestIdentity(input.screenId, input.scheduledAt);
  const href = `/screens/${input.screenId}`;
  const result = await pool.query(
    `INSERT INTO user_notifications (user_id, title, body, href, dedup_key)
     SELECT $1, $2, $3, $4, $5
     WHERE NOT EXISTS (SELECT 1 FROM user_alert_preferences WHERE user_id=$1 AND digest_opt_out)
       AND NOT EXISTS (
         SELECT 1 FROM user_notifications
         WHERE user_id=$1 AND href=$4 AND dedup_key IS NULL
           AND (created_at AT TIME ZONE 'Asia/Kolkata')::date = $6::date
       )
     ON CONFLICT (user_id, dedup_key) WHERE dedup_key IS NOT NULL DO NOTHING
     RETURNING id`,
    [input.userId, input.title, input.body, href, dedupKey, day],
  );
  return { inserted: result.rowCount === 1, emailIdempotencyKey };
}
