import { beforeEach, describe, expect, it, vi } from "vitest";

const fixtures = vi.hoisted(() => ({
  query: vi.fn(),
  syncPrices: vi.fn(),
  syncNews: vi.fn(),
  syncFeeds: vi.fn(),
}));
vi.mock("../../src/screener/db/pool.js", () => ({
  pool: { query: fixtures.query },
}));
vi.mock("../../src/screener/cache/redis.js", () => ({
  cache: { set: vi.fn() },
}));
vi.mock("../../src/screener/ingestion/sync.js", () => ({
  runIngestionSync: fixtures.syncPrices,
}));
vi.mock("../../src/screener/ingestion/newsSync.js", () => ({
  syncDailyMarketNews: fixtures.syncNews,
}));
vi.mock("../../src/screener/ingestion/phaseDFeeds.js", () => ({
  syncPhaseDMarketFeeds: fixtures.syncFeeds,
}));

function marketDispatch() {
  return new Request("http://localhost/scheduled", {
    method: "POST",
    headers: {
      "ce-specversion": "1.0",
      "ce-type": "com.vercel.schedule.v1beta",
      "ce-source": "/fixture",
      "ce-id": "market-occurrence",
      "ce-vssscheduleid": "fixture-schedule",
      "ce-vssschedulename": "daily-market-sync",
      "ce-vssnamespace": "fixture",
      "ce-vssscheduledat": "2026-12-17T13:00:00Z",
      "ce-vssschedulesource": "static",
      "ce-vssexpression": "30 18 * * 1-5",
    },
  });
}

beforeEach(() => {
  vi.resetModules();
  vi.resetAllMocks();
  fixtures.query.mockResolvedValue({
    rowCount: 1,
    rows: [{ started_at: "2026-12-17T13:00:01.000001Z" }],
  });
  fixtures.syncPrices.mockResolvedValue({
    updatedCount: 200,
    adapter: "fixture",
  });
  fixtures.syncNews.mockResolvedValue({ inserted: 0, failedFeeds: 0 });
  fixtures.syncFeeds.mockResolvedValue({
    failedFeeds: [],
    unconfirmedFeeds: [],
    counts: {},
  });
});

describe("market schedule outcomes", () => {
  it("records feed-level partial failures while still acknowledging the dispatch", async () => {
    const { POST } = await import("../../api/schedules/sync-market.js");
    fixtures.syncFeeds.mockResolvedValue({
      counts: { optionContracts: 0 },
      failedFeeds: ["optionContracts"],
      unconfirmedFeeds: [],
    });
    expect((await POST(marketDispatch())).status).toBe(200);
    expect(fixtures.query).toHaveBeenNthCalledWith(
      2,
      expect.stringContaining("UPDATE scheduler_job_runs"),
      [
        "daily-market-sync",
        "market-occurrence",
        expect.any(Number),
        "PARTIAL",
        expect.stringContaining("optionContracts"),
        JSON.stringify({
          equities: "SUCCEEDED",
          news: "SUCCEEDED",
          phaseD: "PARTIAL",
          screen_alert_worker: "SUCCEEDED",
          optionContracts: "FAILED",
        }),
        "2026-12-17T13:00:01.000001Z",
      ],
    );
  });

  it("does not call ambiguous zero-row feeds successful and distinguishes them from rejected feeds", async () => {
    const { POST } = await import("../../api/schedules/sync-market.js");
    fixtures.syncFeeds.mockResolvedValue({
      counts: { optionContracts: 0, sectorFpi: 0, institutionalFlows: 2 },
      failedFeeds: ["optionContracts"],
      unconfirmedFeeds: ["sectorFpi"],
    });
    expect((await POST(marketDispatch())).status).toBe(200);
    const params = fixtures.query.mock.calls[1]?.[1];
    expect(params?.[3]).toBe("PARTIAL");
    expect(JSON.parse(params?.[5])).toMatchObject({
      phaseD: "PARTIAL",
      optionContracts: "FAILED",
      sectorFpi: "PARTIAL",
    });
    expect(params?.[4]).toContain("unconfirmed: sectorFpi");
  });

  it("records IndianAPI failure categories without demoting successful equities", async () => {
    const { POST } = await import("../../api/schedules/sync-market.js");
    fixtures.syncFeeds.mockResolvedValue({
      counts: { ipos: 0, commodities: 0 },
      failedFeeds: ["ipos", "commodities"],
      unconfirmedFeeds: [],
      failureReasons: {
        ipos: "AUTHENTICATION_REJECTED_HTTP_401",
        commodities: "PAYMENT_REQUIRED_HTTP_402",
      },
    });
    expect((await POST(marketDispatch())).status).toBe(200);
    const params = fixtures.query.mock.calls[1]?.[1];
    expect(params?.[3]).toBe("PARTIAL");
    expect(params?.[4]).toContain("AUTHENTICATION_REJECTED_HTTP_401");
    expect(params?.[4]).toContain("PAYMENT_REQUIRED_HTTP_402");
    expect(JSON.parse(params?.[5])).toMatchObject({
      equities: "SUCCEEDED",
      ipos: "FAILED",
      commodities: "FAILED",
    });
  });
  it("reports incomplete equity coverage as PARTIAL even when auxiliary feeds succeed", async () => {
    const { POST } = await import("../../api/schedules/sync-market.js");
    fixtures.syncPrices.mockResolvedValue({
      updatedCount: 200,
      adapter: "fixture",
      excludedCount: 3,
      coverageIncomplete: true,
    });
    expect((await POST(marketDispatch())).status).toBe(200);
    expect(fixtures.query.mock.calls[1]?.[1]?.[3]).toBe("PARTIAL");
    expect(JSON.parse(fixtures.query.mock.calls[1]?.[1]?.[5]).equities).toBe(
      "PARTIAL",
    );
  });

  it("keeps news and other independent feeds running when the exact equity archive is unavailable", async () => {
    const { POST } = await import("../../api/schedules/sync-market.js");
    fixtures.syncPrices.mockResolvedValue({
      updatedCount: 0,
      excludedCount: 2,
      adapter: "NSE_BHAVCOPY",
      skippedReason: "NO_VALID_TICKS",
      failedFeeds: ["nse_equities", "bse_equities"],
    });
    expect((await POST(marketDispatch())).status).toBe(200);
    expect(fixtures.syncNews).toHaveBeenCalledTimes(1);
    expect(fixtures.syncFeeds).toHaveBeenCalledTimes(1);
    const params = fixtures.query.mock.calls[1]?.[1];
    expect(params?.[3]).toBe("PARTIAL");
    expect(JSON.parse(params?.[5])).toMatchObject({
      equities: "FAILED",
      news: "SUCCEEDED",
      phaseD: "SUCCEEDED",
      nse_equities: "FAILED",
      bse_equities: "FAILED",
      screen_alert_worker: "SKIPPED",
    });
  });
});

describe("market schedule lifecycle", () => {
  it("records an intentional holiday skip as SKIPPED", async () => {
    const { POST } = await import("../../api/schedules/sync-market.js");
    fixtures.syncPrices.mockResolvedValue({
      updatedCount: 0,
      adapter: "fixture",
      excludedCount: 0,
      skippedReason: "NON_TRADING_DAY",
    });
    expect((await POST(marketDispatch())).status).toBe(200);
    expect(fixtures.query.mock.calls[1]?.[1]?.[3]).toBe("SKIPPED");
    expect(fixtures.syncNews).not.toHaveBeenCalled();
  });

  it("records an exception and scopes a successful redelivery to its own attempt", async () => {
    const { POST } = await import("../../api/schedules/sync-market.js");
    const failure = new Error("equities fixture failed");
    fixtures.syncPrices.mockRejectedValueOnce(failure);
    await expect(POST(marketDispatch())).rejects.toThrow(failure);
    expect(fixtures.query.mock.calls[1]?.[1]?.[3]).toBe("FAILED");

    fixtures.query.mockResolvedValueOnce({
      rows: [{ started_at: "2026-12-17T13:02:01.000002Z" }],
    });
    expect((await POST(marketDispatch())).status).toBe(200);
    expect(fixtures.query.mock.calls[2]?.[0]).toContain(
      "SET trigger_type = 'RETRY'",
    );
    expect(fixtures.query.mock.calls[3]?.[1]?.[3]).toBe("SUCCEEDED");
    expect(fixtures.query.mock.calls[3]?.[1]?.[6]).toBe(
      "2026-12-17T13:02:01.000002Z",
    );
  });
  it("fails closed if the start cannot be durably recorded", async () => {
    const { POST } = await import("../../api/schedules/sync-market.js");
    fixtures.query.mockRejectedValueOnce(new Error("ledger unavailable"));
    await expect(POST(marketDispatch())).rejects.toThrow("ledger unavailable");
    expect(fixtures.syncPrices).not.toHaveBeenCalled();
  });

  it("acknowledges a duplicate without repeating side effects", async () => {
    const { POST } = await import("../../api/schedules/sync-market.js");
    fixtures.query.mockResolvedValueOnce({ rowCount: 0, rows: [] });
    expect((await POST(marketDispatch())).status).toBe(200);
    expect(fixtures.query.mock.calls[0]?.[0]).toContain(
      "WHERE scheduler_job_runs.outcome IN ('FAILED', 'PARTIAL')",
    );
    expect(fixtures.syncPrices).not.toHaveBeenCalled();
    expect(fixtures.query).toHaveBeenCalledTimes(1);
  });

  it("rejects a lost terminal transition instead of acknowledging success", async () => {
    const { POST } = await import("../../api/schedules/sync-market.js");
    fixtures.query.mockResolvedValueOnce({
      rowCount: 1,
      rows: [{ started_at: "2026-12-17T13:00:01.000001Z" }],
    });
    fixtures.query.mockResolvedValueOnce({ rowCount: 0, rows: [] });
    await expect(POST(marketDispatch())).rejects.toThrow(
      "no longer the running attempt",
    );
    expect(fixtures.query).toHaveBeenCalledTimes(2);
  });
});
