import { randomUUID } from "node:crypto";
import type http from "node:http";
import { describe, expect, it, vi } from "vitest";
import { createApp } from "../../src/screener/server/app.js";
import { pool } from "../../src/screener/db/pool.js";
import { cache } from "../../src/screener/cache/redis.js";
import { migrateAccountEmail } from "../../src/screener/db/migrate_v14_account_email.js";

async function createEmailVerificationFixture() {
  const database = new URL(process.env.DATABASE_URL ?? "");
  if (
    !["127.0.0.1", "localhost", "[::1]"].includes(database.hostname) ||
    database.pathname !== "/rhea_screener"
  ) {
    throw new Error("Disposable local database required");
  }
  const server = await new Promise<http.Server>((resolve) => {
    const s = createApp().listen(0, () => resolve(s));
  });
  const base = `http://localhost:${(server.address() as { port: number }).port}/api/v1/auth`;
  const realFetch = globalThis.fetch.bind(globalThis);
  const accounts: number[] = [];
  const delivered = new Map<string, string>();
  let failDelivery = false;
  let providerCalls = 0;
  const send = vi
    .spyOn(globalThis, "fetch")
    .mockImplementation(async (input, init) => {
      if (String(input) !== "https://api.resend.com/emails")
        return realFetch(input, init);
      providerCalls++;
      const body = JSON.parse(String(init?.body));
      expect(body.to).toHaveLength(1);
      const code = String(body.text).match(/\b\d{6}\b/)?.[0];
      expect(code).toBeDefined();
      if (failDelivery) return new Response("{}", { status: 502 });
      delivered.set(body.to[0], code!);
      return Response.json({ id: "local-provider-acceptance" });
    });
  const post = (path: string, body: object, token?: string) =>
    realFetch(`${base}${path}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify(body),
    });
  const me = async (token: string) =>
    (await (
      await realFetch(`${base}/me`, {
        headers: { Authorization: `Bearer ${token}` },
      })
    ).json()) as { user: { emailVerified: boolean } };
  const register = async () => {
    const email = `audit-${randomUUID()}@example.com`;
    const response = await post("/register", {
      email,
      password: "audit-password-123",
      emailVerified: true,
    });
    expect(response.status).toBe(201);
    const data = (await response.json()) as {
      token: string;
      user: {
        id: number;
        email: string;
        emailVerified: boolean;
        tier: string;
      };
    };
    accounts.push(data.user.id);
    expect(data.user).toMatchObject({
      email,
      tier: "FREE",
      emailVerified: false,
    });
    return { email, token: data.token as string, id: data.user.id as number };
  };
  return {
    server,
    accounts,
    delivered,
    send,
    post,
    me,
    register,
    setFailDelivery: (value: boolean) => {
      failDelivery = value;
    },
    providerCallCount: () => providerCalls,
  };
}

describe("F31 server-confirmed account email ownership", () => {
  it("keeps unverified accounts usable, requires actual provider acceptance and account-bound single-use proof", async () => {
    const {
      server,
      accounts,
      delivered,
      send,
      post,
      me,
      register,
      setFailDelivery,
      providerCallCount,
    } = await createEmailVerificationFixture();
    try {
      for (let i = 0; i < 20 && !(await cache.checkHealth()); i++)
        await new Promise((r) => setTimeout(r, 25));
      expect(await cache.checkHealth()).toBe(true);
      const [a, b, c] = [await register(), await register(), await register()];
      expect((await me(a.token)).user.emailVerified).toBe(false);
      expect(
        (await post("/otp/request", { destination: a.email })).status,
      ).toBe(401);
      expect(
        (await post("/otp/request", { destination: b.email }, a.token)).status,
      ).toBe(400);
      vi.stubEnv("RESEND_API_KEY", "");
      vi.stubEnv("RESEND_FROM_EMAIL", "");
      expect((await post("/otp/request", {}, a.token)).status).toBe(503);
      expect(providerCallCount()).toBe(0);

      vi.stubEnv("RESEND_API_KEY", "local-test-provider-key");
      vi.stubEnv("RESEND_FROM_EMAIL", "Audit test <audit@example.com>");
      setFailDelivery(true);
      const failed = await post("/otp/request", {}, c.token);
      expect(failed.status).toBe(502);
      expect(await failed.json()).not.toHaveProperty("accepted", true);
      expect((await post("/otp/request", {}, c.token)).status).toBe(429);
      expect((await me(c.token)).user.emailVerified).toBe(false);

      setFailDelivery(false);
      const requested = await post("/otp/request", {}, a.token);
      expect(requested.status).toBe(200);
      expect(await requested.json()).toEqual({
        accepted: true,
        expiresInSeconds: 300,
      });
      const aCode = delivered.get(a.email)!;
      expect(aCode).toMatch(/^\d{6}$/);
      expect((await post("/otp/request", {}, a.token)).status).toBe(429);
      expect(
        (
          await post(
            "/otp/verify",
            { destination: a.email, code: aCode },
            b.token,
          )
        ).status,
      ).toBe(400);
      expect((await post("/otp/verify", { code: aCode }, b.token)).status).toBe(
        400,
      );
      expect((await post("/otp/verify", { code: aCode })).status).toBe(401);
      const results = await Promise.all([
        post("/otp/verify", { code: aCode }, a.token),
        post("/otp/verify", { code: aCode }, a.token),
      ]);
      expect(results.map((r) => r.status).sort()).toEqual([200, 400]);
      expect((await me(a.token)).user.emailVerified).toBe(true);
      expect((await me(b.token)).user.emailVerified).toBe(false);
      expect((await post("/otp/verify", { code: aCode }, a.token)).status).toBe(
        400,
      );
      expect(await (await post("/otp/request", {}, a.token)).json()).toEqual({
        alreadyVerified: true,
        accepted: false,
      });
      const login = await post("/login", {
        email: a.email,
        password: "audit-password-123",
      });
      expect(
        ((await login.json()) as { user: { emailVerified: boolean } }).user
          .emailVerified,
      ).toBe(true);

      // Exhaustion may not erase the remaining cooldown or allow replay.
      expect((await post("/otp/request", {}, b.token)).status).toBe(200);
      const bCode = delivered.get(b.email)!;
      const wrong = bCode === "100000" ? "100001" : "100000";
      for (let i = 0; i < 5; i++)
        expect(
          (await post("/otp/verify", { code: wrong }, b.token)).status,
        ).toBe(400);
      expect((await post("/otp/verify", { code: bCode }, b.token)).status).toBe(
        429,
      );
      expect((await post("/otp/request", {}, b.token)).status).toBe(429);

      // Repeated migrations must not fabricate/reset existing verified state.
      await migrateAccountEmail();
      expect((await me(a.token)).user.emailVerified).toBe(true);
      await pool.query("UPDATE users SET email=$1 WHERE id=$2", [
        `changed-${randomUUID()}@example.com`,
        a.id,
      ]);
      expect((await me(a.token)).user.emailVerified).toBe(false);
      expect((await post("/otp/verify", { code: aCode }, a.token)).status).toBe(
        400,
      );
    } finally {
      send.mockRestore();
      vi.unstubAllEnvs();
      await new Promise<void>((resolve) => server.close(() => resolve()));
      if (accounts.length)
        await pool.query("DELETE FROM users WHERE id=ANY($1::int[])", [
          accounts,
        ]);
    }
  });
});
