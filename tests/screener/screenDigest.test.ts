import { describe, expect, it } from "vitest";
import { randomUUID } from "node:crypto";
import { pool } from "../../src/screener/db/pool.js";
import { migrateDigestEmailOutbox } from "../../src/screener/db/migrate_v17_digest_email_outbox.js";
import {
  reserveScreenDigest,
  screenDigestIdentity,
  claimDigestEmail,
  finishDigestEmail,
  digestEmailState,
} from "../../src/screener/application/screenDigest.js";

function registerF63DailyDigestCases1() {
  it("uses scheduled IST day even when the UTC day or actual run time differs", () => {
    const scheduled = new Date("2026-12-28T20:00:00Z");
    expect(screenDigestIdentity(42, scheduled)).toEqual({
      day: "2026-12-29",
      dedupKey: "alert-digest:42:2026-12-29",
      emailIdempotencyKey: "alert-digest-42-2026-12-29",
    });
  });
  it("permits exactly one winner for concurrent repeats, one for a new day, and none after opt-out", async () => {
    const url = new URL(process.env.DATABASE_URL ?? "");
    if (
      !["127.0.0.1", "localhost", "[::1]"].includes(url.hostname) ||
      url.pathname !== "/rhea_screener"
    )
      throw new Error("Disposable local database required");
    const { id: userId } = (
      await pool.query(
        "INSERT INTO users(email,password_hash,full_name) VALUES ($1,'local-test-only','Audit test') RETURNING id",
        [`digest-${randomUUID()}@example.invalid`],
      )
    ).rows[0];
    try {
      const payload = {
        userId,
        screenId: 42,
        scheduledAt: new Date("2026-12-28T13:00:00Z"),
        title: "Test alert",
        body: "Local test",
      };
      const reservations = await Promise.all(
        Array.from({ length: 12 }, () => reserveScreenDigest(payload)),
      );
      expect(reservations.filter((r) => r.inserted)).toHaveLength(1);
      expect(new Set(reservations.map((r) => r.emailIdempotencyKey)).size).toBe(
        1,
      );
      expect(
        (
          await reserveScreenDigest({
            ...payload,
            scheduledAt: new Date("2026-12-29T13:00:00Z"),
          })
        ).inserted,
      ).toBe(true);
      await pool.query(
        "INSERT INTO user_alert_preferences(user_id,digest_opt_out) VALUES ($1,TRUE) ON CONFLICT(user_id) DO UPDATE SET digest_opt_out=TRUE",
        [userId],
      );
      expect(
        (
          await reserveScreenDigest({
            ...payload,
            scheduledAt: new Date("2026-12-30T13:00:00Z"),
          })
        ).inserted,
      ).toBe(false);
      expect(
        (
          await pool.query(
            "SELECT count(*) FROM user_notifications WHERE user_id=$1",
            [userId],
          )
        ).rows[0].count,
      ).toBe("2");
    } finally {
      await pool.query("DELETE FROM users WHERE id=$1", [userId]);
    }
  });
}

function registerF63DailyDigestCases2() {
  it("atomically records immutable intent, denies concurrent claims, and retains real receipt across replays", async () => {
    const url = new URL(process.env.DATABASE_URL ?? "");
    if (
      !["127.0.0.1", "localhost", "[::1]"].includes(url.hostname) ||
      url.pathname !== "/rhea_screener"
    )
      throw new Error("Disposable local database required");
    const email = {
      recipient: `digest-${randomUUID()}@example.invalid`,
      sender: "test@example.invalid",
      subject: "Original",
      html: "<p>Original</p>",
    };
    const { id: userId } = (
      await pool.query(
        "INSERT INTO users(email,password_hash,full_name,email_verified_at) VALUES ($1,'local-test-only','Audit test',now()) RETURNING id",
        [email.recipient],
      )
    ).rows[0];
    try {
      const payload = {
        userId,
        screenId: userId + 500000,
        scheduledAt: new Date(Date.now() - 1000),
        title: "Test alert",
        body: "Local test",
        email,
      };
      const reservations = await Promise.all(
        Array.from({ length: 12 }, () => reserveScreenDigest(payload)),
      );
      expect(reservations.filter((r) => r.inserted)).toHaveLength(1);
      expect(new Set(reservations.map((r) => r.notificationId)).size).toBe(1);
      const id = reservations[0]!.notificationId!;
      expect(id).toBeGreaterThan(0);
      expect(await digestEmailState(id)).toBe("PENDING");
      const claims = await Promise.all(
        Array.from({ length: 12 }, () => claimDigestEmail(id)),
      );
      expect(claims.filter(Boolean)).toHaveLength(1);
      const first = claims.find(Boolean)!;
      expect(first.subject).toBe("Original");
      await finishDigestEmail(first, null);
      expect(await digestEmailState(id)).toBe("RETRYABLE");
      const replay = await reserveScreenDigest({
        ...payload,
        email: { ...email, subject: "Changed" },
      });
      expect(replay.notificationId).toBe(id);
      const second = (await claimDigestEmail(id))!;
      expect(second.attempts).toBe(2);
      expect(second.idempotency_key).toBe(first.idempotency_key);
      expect(second.subject).toBe("Original");
      await expect(finishDigestEmail(first, "stale-attempt")).rejects.toThrow(
        "superseded",
      );
      await finishDigestEmail(second, "offline-receipt");
      await migrateDigestEmailOutbox(); // populated V17 replay must preserve the receipt
      expect(await digestEmailState(id)).toBe("ACCEPTED");
      expect(await claimDigestEmail(id)).toBeNull();
      expect(
        (
          await pool.query(
            "SELECT provider_receipt_id FROM digest_email_outbox WHERE notification_id=$1",
            [id],
          )
        ).rows[0].provider_receipt_id,
      ).toBe("offline-receipt");
      const stale = await reserveScreenDigest({
        ...payload,
        screenId: payload.screenId + 1,
        scheduledAt: new Date(Date.now() - 24 * 3600000),
      });
      expect(await claimDigestEmail(stale.notificationId!)).toBeNull();
      expect(await digestEmailState(stale.notificationId!)).toBe("EXPIRED");
      const inFlight = await reserveScreenDigest({
        ...payload,
        screenId: payload.screenId + 2,
      });
      const originalClaim = (await claimDigestEmail(inFlight.notificationId!))!;
      await pool.query(
        "UPDATE digest_email_outbox SET claimed_at=now()-interval '61 seconds' WHERE notification_id=$1",
        [inFlight.notificationId],
      );
      const recovered = (await claimDigestEmail(inFlight.notificationId!))!;
      expect(recovered.attempts).toBe(2);
      expect(recovered.idempotency_key).toBe(originalClaim.idempotency_key);
      await finishDigestEmail(recovered, null);
      const final = (await claimDigestEmail(inFlight.notificationId!))!;
      await finishDigestEmail(final, null);
      expect(await digestEmailState(inFlight.notificationId!)).toBe("EXPIRED");
      const cancelled = await reserveScreenDigest({
        ...payload,
        screenId: payload.screenId + 3,
      });
      await pool.query("UPDATE users SET email_verified_at=NULL WHERE id=$1", [
        userId,
      ]);
      expect(await claimDigestEmail(cancelled.notificationId!)).toBeNull();
      expect(await digestEmailState(cancelled.notificationId!)).toBe(
        "CANCELLED",
      );
      const unverified = await reserveScreenDigest({
        ...payload,
        screenId: payload.screenId + 4,
      });
      expect(unverified.inserted).toBe(true);
      expect(unverified.notificationId).toBeNull();
      await pool.query("UPDATE users SET email_verified_at=now() WHERE id=$1", [
        userId,
      ]);
      expect(
        (
          await reserveScreenDigest({
            ...payload,
            screenId: payload.screenId + 4,
          })
        ).notificationId,
      ).toBeNull();
    } finally {
      await pool.query("DELETE FROM users WHERE id=$1", [userId]);
    }
  });
}

describe("F63 daily digest idempotency", () => {
  registerF63DailyDigestCases1();
  registerF63DailyDigestCases2();
});
