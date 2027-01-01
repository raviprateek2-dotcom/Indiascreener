import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Server } from "http";
import { createApp } from "../../src/screener/server/app.js";

describe("V3 Persistence, Broker Import & Live Quote Contracts", () => {
  let server: Server;
  let baseUrl = "";

  beforeAll(async () => {
    const app = createApp();
    await new Promise<void>((resolve) => {
      server = app.listen(0, "127.0.0.1", () => {
        const addr = server.address();
        if (addr && typeof addr === "object") {
          baseUrl = `http://127.0.0.1:${addr.port}`;
        }
        resolve();
      });
    });
  });

  afterAll(async () => {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  });

  it("enforces 401 on unauthenticated /api/v1/user/preferences and exit-rule audit", async () => {
    const [getPref, putPref, evalRes] = await Promise.all([
      fetch(`${baseUrl}/api/v1/user/preferences`),
      fetch(`${baseUrl}/api/v1/user/preferences`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ audienceMode: "mature_investor" }),
      }),
      fetch(`${baseUrl}/api/v1/user/notifications/evaluate-exit-rules`, {
        method: "POST",
      }),
    ]);
    expect(getPref.status).toBe(401);
    expect(putPref.status).toBe(401);
    expect(evalRes.status).toBe(401);
  });

  it("enforces 401 on unauthenticated /api/v1/watchlists/import-positions", async () => {
    const res = await fetch(`${baseUrl}/api/v1/watchlists/import-positions`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ positions: [{ symbol: "TCS", qty: 10 }] }),
    });
    expect(res.status).toBe(401);
  });

  it("handles empty /live-quotes cleanly and rejects invalid symbol on /:symbol/live-quote", async () => {
    const emptyRes = await fetch(
      `${baseUrl}/api/v1/companies/live-quotes?symbols=`,
    );
    expect(emptyRes.status).toBe(200);
    const emptyJson = (await emptyRes.json()) as {
      marketOpen: boolean;
      quotes: Record<string, unknown>;
    };
    expect(typeof emptyJson.marketOpen).toBe("boolean");
    expect(emptyJson.quotes).toEqual({});

    const badSym = await fetch(
      `${baseUrl}/api/v1/companies/INVALID$$SYMBOL/live-quote`,
    );
    expect(badSym.status).toBe(400);
  });
});
