import { afterEach, describe, expect, it, vi } from "vitest";
import {
  getDbQuoteFallback,
  getLiveQuoteForSymbol,
} from "../../src/screener/server/routes/companies.js";
import { cache } from "../../src/screener/cache/redis.js";
import { pool } from "../../src/screener/db/pool.js";

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("F12 live quote provenance and missing prices", () => {
  it.each([
    { rows: [] },
    { rows: [{ current_price: "0", as_of: "2026-12-24" }] },
    { rows: [{ current_price: null, as_of: "2026-12-24" }] },
  ])(
    "returns unavailable rather than a new zero quote: %j",
    async ({ rows }) => {
      vi.spyOn(pool, "query").mockResolvedValue({ rows } as never);
      expect(await getDbQuoteFallback("MISSING", true)).toMatchObject({
        price: null,
        available: false,
        source: "UNAVAILABLE",
        asOfDate: null,
        exchangeTime: null,
      });
    },
  );
  it("retains old EOD observation date during both provider failures", async () => {
    vi.stubEnv("SCREENER_DISABLE_ON_DEMAND_INGESTION", "0");
    vi.spyOn(cache, "get").mockResolvedValue(null);
    vi.spyOn(cache, "set").mockResolvedValue(undefined);
    vi.stubGlobal(
      "fetch",
      vi.fn().mockRejectedValue(new Error("fixture outage")),
    );
    vi.spyOn(pool, "query").mockResolvedValue({
      rows: [{ current_price: "100.25", as_of: "2026-12-24" }],
    } as never);
    expect(await getLiveQuoteForSymbol("TCS", true)).toMatchObject({
      price: 100.25,
      available: true,
      source: "DB EOD Fallback",
      asOfDate: "2026-12-24",
      exchangeTime: null,
      intradayBars: [],
    });
  });
  it("uses provider observation time rather than request time for an exchange quote", async () => {
    vi.stubEnv("SCREENER_DISABLE_ON_DEMAND_INGESTION", "0");
    vi.spyOn(cache, "get").mockResolvedValue(null);
    vi.spyOn(cache, "set").mockResolvedValue(undefined);
    const timestamp = Date.parse("2026-12-24T10:00:00.000Z") / 1000;
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          chart: {
            result: [
              {
                meta: {
                  regularMarketPrice: 100,
                  regularMarketTime: timestamp,
                  chartPreviousClose: 99,
                },
              },
            ],
          },
        }),
      }),
    );
    expect(await getLiveQuoteForSymbol("TCS", true)).toMatchObject({
      price: 100,
      available: true,
      asOfDate: "2026-12-24",
      exchangeTime: "2026-12-24T10:00:00.000Z",
    });
  });
  it("uses only the stored EOD quote in an isolated Preview, ignoring shared cached quotes and external providers", async () => {
    vi.stubEnv("SCREENER_DISABLE_ON_DEMAND_INGESTION", "1");
    const read = vi
      .spyOn(cache, "get")
      .mockResolvedValue({ price: 999, source: "external provider" });
    const write = vi.spyOn(cache, "set").mockResolvedValue(undefined);
    const provider = vi
      .fn()
      .mockRejectedValue(new Error("external network prohibited"));
    vi.stubGlobal("fetch", provider);
    vi.spyOn(pool, "query").mockResolvedValue({
      rows: [{ current_price: "100.25", as_of: "2026-12-24" }],
    } as never);
    expect(await getLiveQuoteForSymbol("TCS", true)).toMatchObject({
      price: 100.25,
      source: "DB EOD Fallback",
      asOfDate: "2026-12-24",
      exchangeTime: null,
      intradayBars: [],
    });
    expect(read).not.toHaveBeenCalled();
    expect(write).not.toHaveBeenCalled();
    expect(provider).not.toHaveBeenCalled();
  });
});
