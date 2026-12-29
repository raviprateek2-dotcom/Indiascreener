import { describe, expect, it } from 'vitest';
import { randomUUID } from 'node:crypto';
import { pool } from '../../src/screener/db/pool.js';
import { reserveScreenDigest, screenDigestIdentity } from '../../src/screener/application/screenDigest.js';

describe('F63 daily digest idempotency', () => {
  it('uses scheduled IST day even when the UTC day or actual run time differs', () => {
    const scheduled = new Date('2026-12-28T20:00:00Z');
    expect(screenDigestIdentity(42, scheduled)).toEqual({
      day: '2026-12-29', dedupKey: 'alert-digest:42:2026-12-29', emailIdempotencyKey: 'alert-digest-42-2026-12-29',
    });
  });
  it('permits exactly one winner for concurrent repeats, one for a new day, and none after opt-out', async () => {
    const url = new URL(process.env.DATABASE_URL ?? '');
    if (!['127.0.0.1','localhost','[::1]'].includes(url.hostname) || url.pathname !== '/rhea_screener') throw new Error('Disposable local database required');
    const { id: userId } = (await pool.query("INSERT INTO users(email,password_hash,full_name) VALUES ($1,'local-test-only','Audit test') RETURNING id",[`digest-${randomUUID()}@example.invalid`])).rows[0];
    try {
      const payload = { userId, screenId: 42, scheduledAt: new Date('2026-12-28T13:00:00Z'), title: 'Test alert', body: 'Local test' };
      const reservations = await Promise.all(Array.from({ length: 12 }, () => reserveScreenDigest(payload)));
      expect(reservations.filter(r => r.inserted)).toHaveLength(1);
      expect(new Set(reservations.map(r => r.emailIdempotencyKey)).size).toBe(1);
      expect((await reserveScreenDigest({...payload,scheduledAt:new Date('2026-12-29T13:00:00Z')})).inserted).toBe(true);
      await pool.query('INSERT INTO user_alert_preferences(user_id,digest_opt_out) VALUES ($1,TRUE) ON CONFLICT(user_id) DO UPDATE SET digest_opt_out=TRUE',[userId]);
      expect((await reserveScreenDigest({...payload,scheduledAt:new Date('2026-12-30T13:00:00Z')})).inserted).toBe(false);
      expect((await pool.query('SELECT count(*) FROM user_notifications WHERE user_id=$1',[userId])).rows[0].count).toBe('2');
    } finally { await pool.query('DELETE FROM users WHERE id=$1',[userId]); }
  });
});
