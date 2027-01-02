import { describe, it, expect, beforeAll, afterAll } from "vitest";
import express from "express";
import type http from "http";
import { createApp } from "../../src/screener/server/app.js";
import { rateLimiter } from "../../src/screener/server/middleware.js";
import { pool } from "../../src/screener/db/pool.js";

let server: http.Server;
let baseUrl = "";

beforeAll(async () => {
  const app = createApp();
  await new Promise<void>((resolve) => {
    server = app.listen(0, () => {
      const addr = server.address() as { port: number };
      baseUrl = `http://localhost:${addr.port}`;
      resolve();
    });
  });
});

afterAll(async () => {
  if (server) {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});

describe("Stage C: Concurrency, Rate Limiter & Durable Queue", () => {
  it("handles 25 concurrent company, screener, and export requests within latency budget", async () => {
    const start = Date.now();
    const tasks = Array.from({ length: 25 }, (_, idx) => {
      if (idx % 3 === 0) {
        return fetch(`${baseUrl}/api/v1/companies/TCS?reporting=consolidated`);
      }
      if (idx % 3 === 1) {
        return fetch(`${baseUrl}/api/v1/screener/run`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            formula: "ROCE > 20 AND Debt to equity < 0.5",
            limit: 10,
          }),
        });
      }
      return fetch(`${baseUrl}/api/v1/export/company-csv`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ symbol: "TCS" }),
      });
    });

    const responses = await Promise.all(tasks);
    const elapsedMs = Date.now() - start;

    for (const res of responses) {
      expect([200, 202]).toContain(res.status);
    }
    expect(elapsedMs).toBeLessThan(15000);
  });

  it("enforces HTTP 429 rate limiting when burst exceeds configured threshold", async () => {
    const limitedApp = express();
    limitedApp.use(rateLimiter(3));
    limitedApp.get("/ping", (_req, res) => res.json({ ok: true }));

    let limitedServer: http.Server | undefined;
    try {
      const port = await new Promise<number>((resolve) => {
        limitedServer = limitedApp.listen(0, () => {
          resolve((limitedServer!.address() as { port: number }).port);
        });
      });

      for (let i = 0; i < 3; i++) {
        const okRes = await fetch(`http://localhost:${port}/ping`);
        expect(okRes.status).toBe(200);
      }

      const blockedRes = await fetch(`http://localhost:${port}/ping`);
      expect(blockedRes.status).toBe(429);
      const body = (await blockedRes.json()) as {
        error: string;
        retryAfterSeconds: number;
      };
      expect(body.retryAfterSeconds).toBeGreaterThan(0);
    } finally {
      if (limitedServer) {
        await new Promise<void>((resolve) =>
          limitedServer!.close(() => resolve()),
        );
      }
    }
  });

  it("persists background export job state durably to PostgreSQL background_jobs table", async () => {
    const res = await fetch(`${baseUrl}/api/v1/export/company-csv`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ symbol: "INFY" }),
    });
    expect(res.status).toBe(202);
    const { jobId, statusUrl } = (await res.json()) as {
      jobId: string;
      statusUrl: string;
    };

    // Poll until background queue completes earlier burst jobs and this job
    let finalStatus = "PENDING";
    for (let i = 0; i < 20; i++) {
      const st = (await fetch(`${baseUrl}${statusUrl}`).then((r) =>
        r.json(),
      )) as { status: string };
      finalStatus = st.status;
      if (finalStatus === "COMPLETED" || finalStatus === "DLQ") break;
      await new Promise((r) => setTimeout(r, 150));
    }
    expect(finalStatus).toBe("COMPLETED");

    const dbRes = await pool.query<{
      id: string;
      type: string;
      status: string;
    }>(`SELECT id, type, status FROM background_jobs WHERE id = $1`, [jobId]);
    expect(dbRes.rows.length).toBe(1);
    expect(dbRes.rows[0]?.type).toBe("EXPORT_CSV");
    expect(dbRes.rows[0]?.status).toBe("COMPLETED");
  });
});

describe("Stage C: E2E Frontend Assets & DPDP Lifecycle", () => {
  it("serves the legacy client and its assets at their explicit paths", async () => {
    const [html, css, themeCss, coreJs, compJs, scrJs] = await Promise.all([
      fetch(`${baseUrl}/legacy-spa.html`),
      fetch(`${baseUrl}/style.css`),
      fetch(`${baseUrl}/styles/theme.css`),
      fetch(`${baseUrl}/js/core.js`),
      fetch(`${baseUrl}/js/company.js`),
      fetch(`${baseUrl}/js/screener.js`),
    ]);

    expect(html.status).toBe(200);
    expect(css.status).toBe(200);
    expect(themeCss.status).toBe(200);
    expect(coreJs.status).toBe(200);
    expect(compJs.status).toBe(200);
    expect(scrJs.status).toBe(200);

    const htmlText = await html.text();
    expect(htmlText).toContain('data-theme="light"');
    expect(htmlText).toContain("/js/core.js");
    expect(htmlText).toContain("/js/company.js");
    expect(htmlText).toContain("/js/screener.js");
    const missing = await fetch(`${baseUrl}/missing-client-asset.js`);
    expect(missing.status).toBe(404);
    expect(await missing.text()).not.toContain("index.html");
  });

  it("completes full register -> login -> DPDP export -> DPDP account erasure lifecycle", async () => {
    const testEmail = `e2e_dpdp_${Date.now()}@example.com`;
    const regRes = await fetch(`${baseUrl}/api/v1/auth/register`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: testEmail,
        password: "SecurePassword123!",
        fullName: "E2E Tester",
      }),
    });
    expect(regRes.status).toBe(201);
    const { token } = (await regRes.json()) as { token: string };

    const expRes = await fetch(`${baseUrl}/api/v1/user/export-data`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    expect(expRes.status).toBe(200);
    const expData = (await expRes.json()) as { profile: { email: string } };
    expect(expData.profile.email).toBe(testEmail);

    const delRes = await fetch(`${baseUrl}/api/v1/user/delete-account`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}` },
    });
    expect(delRes.status).toBe(200);

    // Verify erased user can no longer log in
    const loginAfter = await fetch(`${baseUrl}/api/v1/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: testEmail,
        password: "SecurePassword123!",
      }),
    });
    expect(loginAfter.status).toBe(401);
  });
});
