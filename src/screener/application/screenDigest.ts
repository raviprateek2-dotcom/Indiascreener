import { pool } from "../db/pool.js";
import { indiaMarketClock } from "../ingestion/marketCalendar.js";

export function screenDigestIdentity(screenId: number, scheduledAt: Date) {
  if (
    !Number.isSafeInteger(screenId) ||
    screenId <= 0 ||
    !Number.isFinite(scheduledAt.getTime())
  )
    throw new Error("Invalid digest identity");
  const day = indiaMarketClock(scheduledAt).date;
  return {
    day,
    dedupKey: `alert-digest:${screenId}:${day}`,
    emailIdempotencyKey: `alert-digest-${screenId}-${day}`,
  };
}

export type DigestEmail = {
  recipient: string;
  sender: string;
  subject: string;
  html: string;
};

/** One SQL statement commits the notification and immutable email intent together. */
export async function reserveScreenDigest(input: {
  userId: number;
  screenId: number;
  scheduledAt: Date;
  title: string;
  body: string;
  email?: DigestEmail;
}) {
  const { day, dedupKey, emailIdempotencyKey } = screenDigestIdentity(
    input.screenId,
    input.scheduledAt,
  );
  const href = `/screens/${input.screenId}`;
  const result = await pool.query<{ id: number; queued: boolean }>(
    `WITH inserted AS (
       INSERT INTO user_notifications (user_id, title, body, href, dedup_key)
       SELECT $1, $2, $3, $4, $5
       WHERE NOT EXISTS (SELECT 1 FROM user_alert_preferences WHERE user_id=$1 AND digest_opt_out)
         AND NOT EXISTS (
           SELECT 1 FROM user_notifications
           WHERE user_id=$1 AND href=$4 AND dedup_key IS NULL
             AND (created_at AT TIME ZONE 'Asia/Kolkata')::date = $6::date
         )
       ON CONFLICT (user_id, dedup_key) WHERE dedup_key IS NOT NULL DO NOTHING
       RETURNING id
     ), queued AS (
       INSERT INTO digest_email_outbox (notification_id,idempotency_key,scheduled_at,recipient,sender,subject,html)
       SELECT inserted.id,$7,$8,$9,$10,$11,$12 FROM inserted
       WHERE $9::text IS NOT NULL AND EXISTS (
         SELECT 1 FROM users WHERE id=$1 AND email=$9 AND email_verified_at IS NOT NULL
       )
       RETURNING notification_id
     )
     SELECT inserted.id, queued.notification_id IS NOT NULL AS queued
     FROM inserted LEFT JOIN queued ON queued.notification_id=inserted.id`,
    [
      input.userId,
      input.title,
      input.body,
      href,
      dedupKey,
      day,
      emailIdempotencyKey,
      input.scheduledAt,
      input.email?.recipient ?? null,
      input.email?.sender ?? null,
      input.email?.subject ?? null,
      input.email?.html ?? null,
    ],
  );
  if (result.rows[0])
    return {
      inserted: true,
      emailIdempotencyKey,
      notificationId: result.rows[0].queued ? result.rows[0].id : null,
    };
  // A legacy notification without intent is never reconstructed or resent.
  const existing = await pool.query<{ notification_id: number }>(
    `SELECT o.notification_id FROM digest_email_outbox o
     JOIN user_notifications n ON n.id=o.notification_id
     WHERE n.user_id=$1 AND n.dedup_key=$2`,
    [input.userId, dedupKey],
  );
  return {
    inserted: false,
    emailIdempotencyKey,
    notificationId: existing.rows[0]?.notification_id ?? null,
  };
}

type Claim = DigestEmail & {
  notification_id: number;
  attempts: number;
  idempotency_key: string;
};
type State =
  | "PENDING"
  | "IN_FLIGHT"
  | "RETRYABLE"
  | "ACCEPTED"
  | "EXPIRED"
  | "CANCELLED";

/** The lease exceeds the bounded provider request; retries reuse the exact request and key. */
export async function claimDigestEmail(
  notificationId: number,
): Promise<Claim | null> {
  const { rows } = await pool.query<Claim>(
    `UPDATE digest_email_outbox o SET status='IN_FLIGHT', attempts=attempts+1, claimed_at=clock_timestamp()
     FROM user_notifications n, users u
     WHERE o.notification_id=$1 AND n.id=o.notification_id AND u.id=n.user_id
       AND u.email=o.recipient AND u.email_verified_at IS NOT NULL
       AND NOT EXISTS (SELECT 1 FROM user_alert_preferences p WHERE p.user_id=u.id AND p.digest_opt_out)
       AND o.attempts<3 AND o.scheduled_at <= clock_timestamp()
       AND o.scheduled_at > clock_timestamp() - interval '23 hours'
       AND (o.status IN ('PENDING','RETRYABLE') OR (o.status='IN_FLIGHT' AND o.claimed_at < clock_timestamp() - interval '60 seconds'))
     RETURNING o.notification_id,o.attempts,o.idempotency_key,o.recipient,o.sender,o.subject,o.html`,
    [notificationId],
  );
  return rows[0] ?? null;
}

/** No raw provider error or credentials are stored; an exact attempt owns its receipt. */
export async function finishDigestEmail(
  claim: Claim,
  receipt: string | null,
): Promise<void> {
  const result = await pool.query(
    `UPDATE digest_email_outbox SET status=CASE WHEN $3::text IS NOT NULL THEN 'ACCEPTED'
             WHEN attempts>=3 THEN 'EXPIRED' ELSE 'RETRYABLE' END,
       provider_receipt_id=$3, accepted_at=CASE WHEN $3::text IS NOT NULL THEN clock_timestamp() ELSE NULL END
     WHERE notification_id=$1 AND attempts=$2 AND status='IN_FLIGHT'`,
    [claim.notification_id, claim.attempts, receipt],
  );
  if (result.rowCount !== 1)
    throw new Error("Digest email claim was superseded");
}

/** Persist terminal non-delivery states when no active provider attempt can still finish. */
export async function digestEmailState(
  notificationId: number,
): Promise<State | null> {
  await pool.query(
    `UPDATE digest_email_outbox o SET status=CASE
       WHEN NOT EXISTS (SELECT 1 FROM user_notifications n JOIN users u ON u.id=n.user_id
         WHERE n.id=o.notification_id AND u.email=o.recipient AND u.email_verified_at IS NOT NULL
         AND NOT EXISTS (SELECT 1 FROM user_alert_preferences p WHERE p.user_id=u.id AND p.digest_opt_out))
       THEN 'CANCELLED' ELSE 'EXPIRED' END
     WHERE o.notification_id=$1 AND o.status IN ('PENDING','RETRYABLE','IN_FLIGHT')
       AND (o.status<>'IN_FLIGHT' OR o.claimed_at < clock_timestamp() - interval '60 seconds')
       AND (o.attempts>=3 OR o.scheduled_at <= clock_timestamp() - interval '23 hours'
         OR NOT EXISTS (SELECT 1 FROM user_notifications n JOIN users u ON u.id=n.user_id
           WHERE n.id=o.notification_id AND u.email=o.recipient AND u.email_verified_at IS NOT NULL
           AND NOT EXISTS (SELECT 1 FROM user_alert_preferences p WHERE p.user_id=u.id AND p.digest_opt_out)))`,
    [notificationId],
  );
  const { rows } = await pool.query<{ status: State }>(
    "SELECT status FROM digest_email_outbox WHERE notification_id=$1",
    [notificationId],
  );
  return rows[0]?.status ?? null;
}
