import { beforeEach, afterEach, describe, expect, it, vi } from "vitest";
const fixtures = vi.hoisted(() => ({
  query: vi.fn(),
  refresh: vi.fn(),
  candidates: vi.fn(),
  attempt: vi.fn(),
  sync: vi.fn(),
  ratings: vi.fn(),
}));
vi.mock("../../src/screener/db/pool.js", () => ({
  pool: { query: fixtures.query },
  refreshMaterializedView: fixtures.refresh,
}));
vi.mock("../../src/screener/cache/redis.js", () => ({
  cache: { set: vi.fn() },
}));
vi.mock("../../src/screener/ingestion/fundamentalCandidates.js", () => ({
  selectFundamentalCandidates: fixtures.candidates,
  recordFundamentalAttempt: fixtures.attempt,
}));
vi.mock("../../src/screener/ingestion/indianApiSync.js", () => ({
  syncCompanyFromIndianApi: fixtures.sync,
}));
vi.mock("../../src/screener/ingestion/phaseDFeeds.js", () => ({
  syncCompanyCreditRatings: fixtures.ratings,
}));
function dispatch() {
  return new Request("http://localhost/scheduled", {
    method: "POST",
    headers: {
      "ce-specversion": "1.0",
      "ce-type": "com.vercel.schedule.v1beta",
      "ce-source": "/fixture",
      "ce-id": "fundamentals-test",
      "ce-vssscheduleid": "fixture-schedule",
      "ce-vssschedulename": "weekly-fundamentals-sync",
      "ce-vssnamespace": "fixture",
      "ce-vssscheduledat": "2026-12-27T02:30:00Z",
      "ce-vssschedulesource": "static",
      "ce-vssexpression": "0 8 * * 0",
    },
  });
}
describe("fundamentals worker evidence", () => {
  beforeEach(() => {
    vi.resetModules();
    vi.resetAllMocks();
    vi.stubEnv("INDIAN_API_KEY", "local-fixture");
    vi.stubEnv("INDIANAPI_KEY", "");
    fixtures.query.mockResolvedValue({
      rowCount: 1,
      rows: [{ started_at: "2026-12-27T02:30:00Z" }],
    });
    fixtures.candidates.mockResolvedValue([{ id: 1, symbol: "FIXTURE" }]);
    fixtures.sync.mockResolvedValue({
      annualsUpserted: 1,
      quarterliesUpserted: 2,
    });
    fixtures.ratings.mockResolvedValue(0);
    fixtures.refresh.mockResolvedValue(undefined);
  });
  afterEach(() => vi.unstubAllEnvs());
  it("records actual statement writes, even if no new ratings are returned", async () => {
    const { POST } = await import("../../api/schedules/sync-fundamentals.js");
    expect((await POST(dispatch())).status).toBe(200);
    expect(fixtures.attempt).toHaveBeenCalledWith({
      companyId: 1,
      executionId: "fundamentals-test",
      statementsWritten: 3,
      ratingsWritten: 0,
      status: "SUCCESS",
    });
    expect(fixtures.query.mock.calls[1]?.[1]?.[3]).toBe("SUCCEEDED");
  });
  it("does not report no candidate or no persisted data as successful work", async () => {
    const { POST } = await import("../../api/schedules/sync-fundamentals.js");
    fixtures.candidates.mockResolvedValueOnce([]);
    await POST(dispatch());
    expect(fixtures.query.mock.calls[1]?.[1]?.[3]).toBe("SKIPPED");
    fixtures.sync.mockResolvedValueOnce({
      annualsUpserted: 0,
      quarterliesUpserted: 0,
    });
    await expect(POST(dispatch())).rejects.toThrow("terminal failure");
    expect(fixtures.query.mock.calls[3]?.[1]?.[3]).toBe("FAILED");
    expect(fixtures.refresh).not.toHaveBeenCalled();
    expect(fixtures.attempt.mock.calls[0]?.[0]?.status).toBe("PARTIAL");
  });
  it("records provider rating failures after successful statement writes as partial", async () => {
    const { POST } = await import("../../api/schedules/sync-fundamentals.js");
    fixtures.ratings.mockRejectedValueOnce(
      new Error("provider rejected credentials"),
    );
    await POST(dispatch());
    expect(fixtures.query.mock.calls[1]?.[1]?.[3]).toBe("PARTIAL");
    expect(JSON.parse(fixtures.query.mock.calls[1]?.[1]?.[5])).toEqual({
      financial_statements: "SUCCEEDED",
      credit_rating_actions: "FAILED",
    });
    expect(fixtures.attempt.mock.calls[0]?.[0]?.status).toBe("PARTIAL");
    expect(fixtures.refresh).toHaveBeenCalledTimes(1);
  });
  it("stops an issuer batch after a real classified provider access denial with deferred issuers", async () => {
    const { POST } = await import("../../api/schedules/sync-fundamentals.js");
    const { IndianApiAccessError } =
      await import("../../src/screener/ingestion/indianApiAccess.js");
    fixtures.candidates.mockResolvedValue([
      { id: 1, symbol: "FIXTURE" },
      { id: 2, symbol: "SECOND" },
    ]);
    fixtures.sync.mockRejectedValueOnce(new IndianApiAccessError("stock", 402));
    await expect(POST(dispatch())).rejects.toThrow("terminal failure");
    expect(fixtures.sync).toHaveBeenCalledTimes(1);
    expect(fixtures.ratings).not.toHaveBeenCalled();
    expect(fixtures.attempt.mock.calls[0]?.[0]).toMatchObject({
      status: "FAILED",
      failureReason: "PAYMENT_REQUIRED_HTTP_402",
    });
    const params = fixtures.query.mock.calls[1]?.[1];
    expect(params?.[3]).toBe("FAILED");
    expect(params?.[4]).toContain("PAYMENT_REQUIRED_HTTP_402");
    expect(params?.[4]).toContain("deferred=1");
  });
  it("marks missing credentials failed without contacting the provider", async () => {
    vi.stubEnv("INDIAN_API_KEY", "");
    const { POST } = await import("../../api/schedules/sync-fundamentals.js");
    await expect(POST(dispatch())).rejects.toThrow("terminal failure");
    expect(fixtures.query.mock.calls[1]?.[1]?.[3]).toBe("FAILED");
    expect(fixtures.sync).not.toHaveBeenCalled();
  });
});
