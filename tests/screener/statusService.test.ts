import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

const queryMock = vi.fn();
const cacheGetMock = vi.fn().mockResolvedValue(null);
const cacheSetMock = vi.fn().mockResolvedValue(undefined);

vi.mock("../../src/screener/db/pool.js", () => ({
  pool: { query: queryMock },
}));
vi.mock("../../src/screener/cache/redis.js", () => ({
  cache: { get: cacheGetMock, set: cacheSetMock },
}));

function registerStatusServiceFreshnessCoverageCases1() {
  it("keeps daily freshness CURRENT while known 5Y gaps are PARTIAL, and does not treat an empty ban table as a publication", async () => {
    const { getRichSystemStatus } =
      await import("../../src/screener/analytics/statusService.js");
    const today = new Date().toISOString().slice(0, 10);

    queryMock.mockImplementation(async (sql: string) => {
      if (
        sql.startsWith(
          "SELECT COUNT(*)::int AS c, MAX(as_of)::text AS d FROM companies",
        )
      )
        return { rows: [{ c: 3, d: today }] };
      if (sql.includes("MAX(date)::text AS d FROM price_history"))
        return { rows: [{ c: 1122339, d: today }] };
      if (sql.includes("LEFT JOIN company_listing_evidence"))
        return {
          rows: [
            { id: 1, listing_date: "2010-01-01" },
            { id: 2, listing_date: "2026-01-01" },
            { id: 3, listing_date: null },
          ],
        };
      if (sql.includes("matched_sessions"))
        return { rows: [{ company_id: 1, bars: 20, matched_sessions: 20 }] };
      if (sql.includes("FROM financial_statements"))
        return { rows: [{ c: 100861, cos: 2, d: today }] };
      if (sql.includes("FROM documents_and_filings"))
        return { rows: [{ c: 9599, d: today }] };
      if (sql.includes("FROM mcp_filing_chunks"))
        return { rows: [{ c: 2249, docs: 307, d: today }] };
      if (sql.includes("FROM institutional_flows_daily"))
        return { rows: [{ c: 62, d: today }] };
      if (sql.includes("FROM india_vix_history"))
        return { rows: [{ c: 244, d: today }] };
      if (sql.includes("FROM index_option_chains"))
        return { rows: [{ c: 206, d: today }] };
      if (sql.includes("FROM fno_ban_list"))
        return { rows: [{ c: 0, d: null }] };
      if (sql.includes("FROM mutual_fund_schemes"))
        return { rows: [{ c: 3000, d: today }] };
      if (sql.includes("FROM ipo_tracker"))
        return { rows: [{ c: 95, d: today }] };
      if (sql.includes("FROM commodity_snapshots"))
        return { rows: [{ c: 98, d: today }] };
      if (sql.includes("FROM scheduler_job_runs")) return { rows: [] };
      if (sql.includes("FROM scheduler_monitor_state"))
        return { rows: [{ monitoring_started_at: new Date().toISOString() }] };
      return { rows: [] };
    });

    const res = await getRichSystemStatus(true);
    expect(res.dimensions.freshness).toBe("CURRENT");
    expect(res.dimensions.coverage).toBe("PARTIAL");
    expect(res.overall_status).toBe("FRESH");
    expect(res.data_as_of).toBe(today);

    const ban = res.datasetsList.find(
      (d: { key: string }) => d.key === "fno_ban_list",
    );
    expect(ban?.freshness).toBe("UNKNOWN");
    expect(ban?.freshnessReason).toContain("dated exchange publication");
    expect(
      res.datasetsList.find((d) => d.key === "price_history")?.coverage,
    ).toMatchObject({ state: "PARTIAL", percent: null });
    expect(
      res.datasetsList.find((d) => d.key === "financial_statements")?.coverage,
    ).toMatchObject({ state: "PARTIAL", percent: 66.7 });
    expect(
      res.datasetsList.find((d) => d.key === "india_vix_history")?.coverage,
    ).toMatchObject({ state: "UNKNOWN", percent: null });
    expect(ban?.rowCount).toBe(0);
    expect(ban?.queryFailed).toBe(false);
  });

  it("never defaults to FRESH/CURRENT when critical queries fail", async () => {
    const { getRichSystemStatus } =
      await import("../../src/screener/analytics/statusService.js");
    queryMock.mockImplementation(async (sql: string) => {
      if (sql.includes("FROM scheduler_monitor_state")) return { rows: [] };
      throw new Error("DB connection lost");
    });

    const res = await getRichSystemStatus(true);
    expect(res.dimensions.freshness).toBe("UNAVAILABLE");
    expect(res.overall_status).toBe("UNKNOWN");
    expect(res.data_as_of).toBeNull();
    expect(res.dimensions.jobs).toBe("UNKNOWN");
    const ban = res.datasetsList.find(
      (d: { key: string }) => d.key === "fno_ban_list",
    );
    expect(ban?.freshness).toBe("UNAVAILABLE");
    expect(ban?.rowCount).toBeNull();
    expect(ban?.queryFailed).toBe(true);
  });

  it("keeps the last snapshot cached when an explicit refresh loses the database", async () => {
    const { getRichSystemStatus } =
      await import("../../src/screener/analytics/statusService.js");
    queryMock.mockResolvedValue({ rows: [] });
    const snapshot = await getRichSystemStatus(true);
    cacheSetMock.mockClear();
    queryMock.mockRejectedValue(new Error("DB connection lost"));

    await expect(getRichSystemStatus(true)).rejects.toThrow(
      "Status store unavailable",
    );
    expect(cacheSetMock).not.toHaveBeenCalled();
    cacheGetMock.mockResolvedValueOnce(snapshot);
    await expect(getRichSystemStatus()).resolves.toMatchObject({
      generated_at: snapshot.generated_at,
      servedFromCache: true,
    });
  });

  it("keeps holiday and weekend freshness current through the last exchange session", async () => {
    const { getRichSystemStatus } =
      await import("../../src/screener/analytics/statusService.js");
    queryMock.mockImplementation(async (sql: string) => {
      if (sql.includes("MAX(date)::text AS d FROM price_history"))
        return { rows: [{ c: 10, d: "2026-12-24" }] };
      return { rows: [] };
    });

    for (const time of ["2026-12-25T15:00:00Z", "2026-12-27T09:00:00Z"]) {
      vi.setSystemTime(new Date(time));
      const result = await getRichSystemStatus(true);
      expect(
        result.datasetsList.find(
          (dataset: { key: string }) => dataset.key === "price_history",
        ),
      ).toMatchObject({ freshness: "CURRENT", asOfDate: "2026-12-24" });
      expect(
        result.jobs.find(
          (job: { name: string }) => job.name === "daily-market-sync",
        ),
      ).toMatchObject({ nextExpectedRunAt: "2026-12-28T13:00:00.000Z" });
    }
  });
}

function registerStatusServiceFreshnessCoverageCases2() {
  it("does not claim a current session when the exchange calendar has no coverage", async () => {
    vi.setSystemTime(new Date("2030-01-02T15:00:00Z"));
    const { getRichSystemStatus } =
      await import("../../src/screener/analytics/statusService.js");
    queryMock.mockImplementation(async (sql: string) => ({
      rows: sql.includes("MAX(date)::text AS d FROM price_history")
        ? [{ c: 10, d: "2030-01-02" }]
        : [],
    }));
    const result = await getRichSystemStatus(true);
    expect(
      result.datasetsList.find(
        (dataset: { key: string }) => dataset.key === "price_history",
      ),
    ).toMatchObject({ freshness: "UNKNOWN" });
    expect(result.overall_status).not.toBe("FRESH");
  });

  it("uses the monitoring start, actual scheduled slot, and grace period to detect a missed market run", async () => {
    const { getRichSystemStatus } =
      await import("../../src/screener/analytics/statusService.js");
    let monitoringStartedAt = "2026-12-17T13:01:00Z";
    queryMock.mockImplementation(async (sql: string) => ({
      rows: sql.includes("FROM scheduler_monitor_state")
        ? [{ monitoring_started_at: monitoringStartedAt }]
        : sql.includes("FROM scheduler_job_runs")
          ? [run("SUCCEEDED", "MANUAL")]
          : [],
    }));
    const getMarket = async () => (await getRichSystemStatus(true)).jobs[0];

    vi.setSystemTime(new Date("2026-12-17T13:45:00Z"));
    expect(await getMarket()).toMatchObject({
      state: "HEALTHY",
      missedRunDetected: false,
    });

    monitoringStartedAt = "2026-12-17T12:59:00Z";
    vi.setSystemTime(new Date("2026-12-17T13:44:59Z"));
    expect(await getMarket()).toMatchObject({ missedRunDetected: false });
    vi.setSystemTime(new Date("2026-12-17T13:45:00Z"));
    expect(await getMarket()).toMatchObject({
      state: "MISSED",
      missedRunDetected: true,
      missedRunAt: "2026-12-17T13:00:00.000Z",
    });
    expect((await getRichSystemStatus(true)).needsAttention).toContainEqual(
      expect.objectContaining({
        title: "Daily Market & Feeds Sync — Missed run",
      }),
    );
  });

  it("reports partial, failed, unfinished, and recovered retry states independently of freshness", async () => {
    const { getRichSystemStatus } =
      await import("../../src/screener/analytics/statusService.js");
    let observed = run("PARTIAL");
    queryMock.mockImplementation(async (sql: string) => ({
      rows: sql.includes("FROM scheduler_monitor_state")
        ? [{ monitoring_started_at: "2026-12-17T12:59:00Z" }]
        : sql.includes("FROM scheduler_job_runs")
          ? [observed]
          : [],
    }));
    vi.setSystemTime(new Date("2026-12-17T13:50:00Z"));
    const getMarket = async () => (await getRichSystemStatus(true)).jobs[0];

    expect(await getMarket()).toMatchObject({
      state: "ATTENTION",
      lastSuccessAt: null,
      lastObservedRun: {
        outcome: "PARTIAL",
        feedOutcomes: { options: "FAILED" },
      },
    });
    observed = run("FAILED");
    expect(await getMarket()).toMatchObject({
      state: "ATTENTION",
      lastObservedRun: { outcome: "FAILED" },
    });
    observed = run("RUNNING");
    expect(await getMarket()).toMatchObject({
      state: "ATTENTION",
      unfinishedRun: true,
      missedRunDetected: false,
    });
    observed = {
      ...run("RUNNING", "RETRY"),
      started_at: "2026-12-17T13:49:00Z",
    };
    expect(await getMarket()).toMatchObject({
      state: "RUNNING",
      unfinishedRun: false,
    });
    observed = run("SUCCEEDED", "RETRY");
    expect(await getMarket()).toMatchObject({
      state: "HEALTHY",
      lastSuccessAt: observed.finished_at,
      lastObservedRun: { outcome: "SUCCEEDED", triggerType: "RETRY" },
    });
  });
}

describe("StatusService freshness, coverage & F&O ban semantics", () => {
  beforeEach(() => {
    vi.resetModules();
    vi.clearAllMocks();
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-12-17T13:40:00Z"));
  });

  afterEach(() => vi.useRealTimers());
  registerStatusServiceFreshnessCoverageCases1();
  registerStatusServiceFreshnessCoverageCases2();
});

function run(outcome: string, triggerType = "SCHEDULED") {
  return {
    execution_id: "market-run",
    job_name: "daily-market-sync",
    trigger_type: triggerType,
    scheduled_for: "2026-12-17T13:00:00Z",
    started_at: "2026-12-17T13:01:00Z",
    finished_at: outcome === "RUNNING" ? null : "2026-12-17T13:02:00Z",
    duration_ms: outcome === "RUNNING" ? null : 60_000,
    outcome,
    summary: null,
    feed_outcomes: outcome === "PARTIAL" ? { options: "FAILED" } : {},
  };
}
