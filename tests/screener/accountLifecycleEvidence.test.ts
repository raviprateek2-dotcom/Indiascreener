import { randomUUID } from "node:crypto";
import type http from "node:http";
import { describe, expect, it, vi } from "vitest";
import { createApp } from "../../src/screener/server/app.js";
import { pool } from "../../src/screener/db/pool.js";
import { cache } from "../../src/screener/cache/redis.js";
import {
  saveResearchThread,
  saveActiveResearchThread,
  getResearchThread,
} from "../../src/screener/application/researchChat.js";

async function useServer(run: (base: string) => Promise<void>) {
  const db = new URL(process.env.DATABASE_URL ?? "");
  if (
    process.env.NODE_ENV !== "test" ||
    db.pathname !== "/rhea_screener" ||
    !(
      (db.hostname === "127.0.0.1" && db.port === "5433") ||
      (process.env.GITHUB_ACTIONS === "true" &&
        process.env.CI === "true" &&
        db.hostname === "localhost" &&
        db.port === "5432" &&
        db.username === "sportify_user")
    )
  )
    throw new Error("Disposable database required");
  const server = await new Promise<http.Server>((resolve) => {
    const s = createApp().listen(0, () => resolve(s));
  });
  try {
    await run(
      "http://127.0.0.1:" + (server.address() as { port: number }).port,
    );
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
}
async function register(base: string) {
  const email = randomUUID() + "@example.com";
  const res = await fetch(base + "/api/v1/auth/register", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password: "Test-Only-Strong123!" }),
  });
  expect(res.status).toBe(201);
  const body = (await res.json()) as { token: string };
  const id = (await pool.query("SELECT id FROM users WHERE email=$1", [email]))
    .rows[0].id as number;
  return { id, token: body.token, email };
}
const headers = (token: string) => ({
  Authorization: "Bearer " + token,
  "Content-Type": "application/json",
});
const post = (base: string, path: string, token: string) =>
  fetch(base + path, { method: "POST", headers: headers(token) });
async function cleanup(ids: number[]) {
  await pool.query("DELETE FROM users WHERE id=ANY($1::int[])", [ids]);
  await pool.query("DELETE FROM audit_logs WHERE user_id=ANY($1::int[])", [
    ids,
  ]);
}
describe("F13 cancellation request evidence", () => {
  it("records a durable, serialized pending request without claiming provider cancellation or expiry", async () => {
    await useServer(async (base) => {
      const u = await register(base);
      try {
        expect(
          (await post(base, "/api/v1/billing/cancel", u.token)).status,
        ).toBe(409);
        await pool.query("UPDATE users SET tier='PREMIUM' WHERE id=$1", [u.id]);
        const fn = "local_cancel_guard_" + u.id;
        try {
          await pool.query(
            `CREATE FUNCTION ${fn}() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN IF NEW.user_id=${u.id} AND NEW.action='BILLING_CANCEL_REQUESTED' THEN RAISE EXCEPTION 'local fixture write failure'; END IF; RETURN NEW; END $$`,
          );
          await pool.query(
            `CREATE TRIGGER ${fn} BEFORE INSERT ON audit_logs FOR EACH ROW EXECUTE FUNCTION ${fn}()`,
          );
          expect(
            (await post(base, "/api/v1/billing/cancel", u.token)).status,
          ).toBe(500);
        } finally {
          await pool.query(`DROP TRIGGER IF EXISTS ${fn} ON audit_logs`);
          await pool.query(`DROP FUNCTION IF EXISTS ${fn}()`);
        }
        const responses = await Promise.all([
          post(base, "/api/v1/billing/cancel", u.token),
          post(base, "/api/v1/billing/cancel", u.token),
        ]);
        for (const response of responses) {
          expect(response.status).toBe(202);
          expect(await response.json()).toMatchObject({
            cancellationRequested: true,
            cancelAtPeriodEnd: false,
            providerConfirmed: false,
            periodEndsAt: null,
          });
        }
        expect(
          (
            await pool.query(
              "SELECT COUNT(*)::int AS n FROM audit_logs WHERE user_id=$1 AND action='BILLING_CANCEL_REQUESTED'",
              [u.id],
            )
          ).rows[0].n,
        ).toBe(1);
        await pool.query(
          "INSERT INTO audit_logs(user_id,action,resource_type) VALUES ($1,'BILLING_UNRELATED_TEST','billing')",
          [u.id],
        );
        const status = await fetch(base + "/api/v1/billing/status", {
          headers: headers(u.token),
        });
        expect(await status.json()).toMatchObject({
          subscriptionStatus: "CANCELLATION_REQUESTED",
          tier: "PREMIUM",
          periodEndsAt: null,
          providerConfirmed: false,
          cancelAtPeriodEnd: false,
        });
        // A local verified downgrade must supersede a stale paid JWT claim.
        await pool.query("UPDATE users SET tier='FREE' WHERE id=$1", [u.id]);
        const downgraded = await fetch(base + "/api/v1/billing/status", {
          headers: headers(u.token),
        });
        expect(await downgraded.json()).toMatchObject({
          subscriptionStatus: "FREE",
          tier: "FREE",
          cancellationRequested: false,
        });
      } finally {
        await cleanup([u.id]);
      }
    });
  });
});

describe("F44 scoped active-account erasure", () => {
  it("retains audit evidence, handles cache failure, denies API-key destruction and rejects old JWTs across paired accounts", async () => {
    await useServer(async (base) => {
      const a = await register(base),
        b = await register(base);
      const threadId = randomUUID();
      const state = {
        threadId,
        context: {
          entities: [],
          period: { kind: "TTM" as const, label: "TTM", years: 1 },
          basis: "consolidated" as const,
          metrics: ["overview"],
        },
        turns: [],
        updatedAt: new Date().toISOString(),
      };
      try {
        await saveResearchThread({ ...state, userId: a.id });
        await saveResearchThread({ ...state, userId: b.id });
        await pool.query(
          "INSERT INTO digest_subscribers(email) VALUES($1),($2)",
          [a.email, b.email],
        );
        await pool.query(
          "INSERT INTO watchlists(user_id,name) VALUES ($1,'Local fixture'),($2,'Other fixture')",
          [a.id, b.id],
        );
        await pool.query(
          "INSERT INTO audit_logs(user_id,action,resource_type) VALUES ($1,'LOCAL_AUDIT_TEST','user')",
          [a.id],
        );
        const keyResponse = await post(base, "/api/v1/user/api-keys", a.token);
        expect(keyResponse.status).toBe(201);
        const { rawKey } = (await keyResponse.json()) as { rawKey: string };
        expect(
          (await post(base, "/api/v1/user/delete-account", rawKey)).status,
        ).toBe(401);
        const fault = vi
          .spyOn(cache, "deleteByPrefix")
          .mockRejectedValueOnce(new Error("Redis rejected"));
        const failure = await post(
          base,
          "/api/v1/user/delete-account",
          a.token,
        );
        fault.mockRestore();
        expect(failure.status).toBe(503);
        expect(await failure.json()).toMatchObject({ accountDeleted: false });
        expect(
          (
            await pool.query(
              "SELECT count(*)::int AS n FROM users WHERE id=$1",
              [a.id],
            )
          ).rows[0].n,
        ).toBe(1);
        const deleted = await post(
          base,
          "/api/v1/user/delete-account",
          a.token,
        );
        expect(deleted.status).toBe(200);
        expect(await deleted.json()).toMatchObject({
          accountDeleted: true,
          fullErasureVerified: false,
          erasureStatus: "ACTIVE_ACCOUNT_DELETED",
        });
        for (const endpoint of [
          "/api/v1/user/export-data",
          "/api/v1/user/api-keys",
          "/api/v1/auth/me",
        ]) {
          expect(
            (await fetch(base + endpoint, { headers: headers(a.token) }))
              .status,
          ).toBe(401);
          expect(
            (await fetch(base + endpoint, { headers: headers(b.token) }))
              .status,
          ).toBe(200);
        }
        expect(await getResearchThread(a.id, threadId)).toBeNull();
        await expect(
          saveActiveResearchThread({ ...state, userId: a.id }),
        ).rejects.toThrow("Account no longer active");
        expect(await getResearchThread(a.id, threadId)).toBeNull();
        expect(
          (
            await pool.query(
              "SELECT email FROM digest_subscribers WHERE email=ANY($1::text[])",
              [[a.email, b.email]],
            )
          ).rows,
        ).toEqual([{ email: b.email }]);
        expect(await getResearchThread(b.id, threadId)).not.toBeNull();
        expect(
          (
            await pool.query(
              "SELECT count(*)::int AS n FROM watchlists WHERE user_id=$1",
              [a.id],
            )
          ).rows[0].n,
        ).toBe(0);
        expect(
          (
            await pool.query(
              "SELECT count(*)::int AS n FROM user_api_keys WHERE user_id=$1",
              [a.id],
            )
          ).rows[0].n,
        ).toBe(0);
        expect(
          (
            await pool.query(
              "SELECT count(*)::int AS n FROM audit_logs WHERE user_id=$1 AND action IN ('LOCAL_AUDIT_TEST','DPDP_ACTIVE_ACCOUNT_DELETED')",
              [a.id],
            )
          ).rows[0].n,
        ).toBe(2);
      } finally {
        vi.restoreAllMocks();
        await pool.query(
          "DELETE FROM digest_subscribers WHERE email=ANY($1::text[])",
          [[a.email, b.email]],
        );
        await cleanup([a.id, b.id]);
      }
    });
  });
});
