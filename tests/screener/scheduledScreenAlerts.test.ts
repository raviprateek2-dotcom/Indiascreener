import { describe, expect, it } from "vitest";
import { createHash, randomUUID } from "node:crypto";
import { pool } from "../../src/screener/db/pool.js";
import { runScheduledScreenAlerts } from "../../src/screener/worker/scheduledScreenAlerts.js";

describe("scheduled screen-alert worker transactional completion", () => {
  it("persists a completed occurrence and deduplicates exact replay; invalid screens cannot record completion", async () => {
    const url = new URL(process.env.DATABASE_URL ?? "");
    if (
      !["127.0.0.1", "localhost", "[::1]"].includes(url.hostname) ||
      url.pathname !== "/rhea_screener"
    )
      throw new Error("Disposable database required");
    const occurrence = "local-alert-" + randomUUID();
    const failedOccurrence = occurrence + "-failure";
    const jobId = (id: string) =>
      "schedule_alerts_" + createHash("sha256").update(id).digest("hex");
    const user = (
      await pool.query(
        "INSERT INTO users(email,password_hash) VALUES($1,'unused') RETURNING id",
        [occurrence + "@audit.invalid"],
      )
    ).rows[0].id;
    let restored: number[] = [];
    try {
      restored = (
        await pool.query(
          "UPDATE saved_screens SET alerts_enabled=false WHERE alerts_enabled=true RETURNING id",
        )
      ).rows.map((r) => r.id);
      const screen = (
        await pool.query(
          "INSERT INTO saved_screens(user_id,name,formula,alerts_enabled) VALUES($1,'Audit','Market Capitalization > 0',true) RETURNING id",
          [user],
        )
      ).rows[0].id;
      await Promise.all([
        runScheduledScreenAlerts(occurrence),
        runScheduledScreenAlerts(occurrence),
      ]);
      const completed = (
        await pool.query(
          "SELECT status,attempts,payload FROM background_jobs WHERE id=$1",
          [jobId(occurrence)],
        )
      ).rows[0];
      expect(completed.status).toBe("COMPLETED");
      expect(completed.attempts).toBe(1);
      expect(completed.payload.insertedAlerts).toBeGreaterThan(0);
      const count = async (id: string) =>
        (
          await pool.query(
            "SELECT count(*)::int AS n FROM screen_alerts WHERE saved_screen_id=$1 AND details->>'scheduledExecutionId'=$2",
            [screen, id],
          )
        ).rows[0].n;
      expect(await count(occurrence)).toBe(completed.payload.insertedAlerts);
      // One valid screen followed by an invalid formula must roll back all
      // earlier writes in the same occurrence.
      await pool.query(
        "INSERT INTO saved_screens(user_id,name,formula,alerts_enabled) VALUES($1,'Invalid','!not_a_formula',true)",
        [user],
      );
      await expect(
        runScheduledScreenAlerts(failedOccurrence),
      ).rejects.toThrow();
      expect(await count(failedOccurrence)).toBe(0);
      expect(
        (
          await pool.query(
            "SELECT status,attempts FROM background_jobs WHERE id=$1",
            [jobId(failedOccurrence)],
          )
        ).rows[0],
      ).toEqual({ status: "FAILED", attempts: 1 });
      await pool.query(
        "DELETE FROM saved_screens WHERE user_id=$1 AND name='Invalid'",
        [user],
      );
      await runScheduledScreenAlerts(failedOccurrence);
      expect(await count(failedOccurrence)).toBe(
        completed.payload.insertedAlerts,
      );
      expect(
        (
          await pool.query(
            "SELECT status,attempts FROM background_jobs WHERE id=$1",
            [jobId(failedOccurrence)],
          )
        ).rows[0],
      ).toEqual({ status: "COMPLETED", attempts: 2 });
    } finally {
      await pool.query("DELETE FROM users WHERE id=$1", [user]);
      await pool.query("DELETE FROM background_jobs WHERE id=ANY($1)", [
        [jobId(occurrence), jobId(failedOccurrence)],
      ]);
      if (restored.length)
        await pool.query(
          "UPDATE saved_screens SET alerts_enabled=true WHERE id=ANY($1)",
          [restored],
        );
    }
  });
});
