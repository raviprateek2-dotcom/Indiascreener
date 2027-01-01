import { afterEach, describe, expect, it, vi } from "vitest";
import { getMarketContext } from "../../src/screener/application/marketContext.js";
import * as dbPool from "../../src/screener/db/pool.js";

afterEach(() => {
  vi.restoreAllMocks();
});

describe("Market & Index Context Service (P05, M04-M07, P06)", () => {
  it("queries point-in-time index membership when asOfDate is provided and marks partial archives", async () => {
    const queries: Array<{ sql: string; params?: unknown[] | undefined }> = [];
    vi.spyOn(dbPool, "queryResearch").mockImplementation((async (
      sql: string,
      params?: unknown[],
    ) => {
      queries.push({ sql, params });
      if (
        sql.includes("FROM institutional_flows_daily") &&
        sql.includes("SUM(net_flow_cr)")
      ) {
        return {
          rows: [
            {
              category: "FII",
              days: 20,
              signed_sum_cr: "-4250.50",
              latest_date: "2026-12-11",
              source: "NSE_FII_DII",
            },
          ],
        };
      }
      if (sql.includes("FROM india_vix_history")) {
        return {
          rows: [
            {
              obs_date: "2026-12-11",
              close_value: "13.8500",
              prev_close: "14.1000",
              change_pct: "-1.77",
              cadence: "DAILY_EOD",
              source: "NSE_VIX",
            },
          ],
        };
      }
      if (sql.includes("FROM index_constituent_membership")) {
        return {
          rows: [
            {
              symbol: "WIPRO",
              name: "Wipro Ltd",
              exchange: "BOTH",
              market_cap: "280000",
              weight_pct: "0.850",
              return_1d_pct: "1.12",
              price_as_of: "2026-12-11",
              effective_from: "2020-01-01",
              effective_to: "2025-12-31",
              source_event: "Removed in Dec 2025 rebalance",
              archive_complete: false,
              source: "NSE_INDEX_ARCHIVE",
            },
          ],
        };
      }
      return { rows: [] };
    }) as never);

    const ctx = await getMarketContext({
      indexSymbol: "NIFTY 50",
      asOfDate: "2025-09-30",
    });
    expect(ctx.indexConstituents.isHistorical).toBe(true);
    expect(ctx.indexConstituents.asOfDate).toBe("2025-09-30");
    expect(ctx.indexConstituents.archiveComplete).toBe(false);
    expect(ctx.indexConstituents.constituents[0]?.symbol).toBe("WIPRO");
    expect(ctx.indiaVix.latest?.cadence).toBe("DAILY_EOD");
    expect(ctx.institutionalFlows.aggregates30d[0]?.signed_sum_cr).toBe(
      "-4250.50",
    );
    expect(
      queries.some((q) => q.sql.includes("effective_from <= $2::date")),
    ).toBe(true);
  });
});
