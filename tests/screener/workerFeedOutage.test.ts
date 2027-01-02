import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mock = vi.hoisted(() => ({ query: vi.fn(), fetch: vi.fn() }));
vi.mock("../../src/screener/db/pool.js", () => ({
  pool: { query: mock.query },
}));
vi.mock("../../src/screener/cache/redis.js", () => ({
  cache: { set: vi.fn() },
}));
import {
  syncBulkAndBlockDeals,
  syncCorporateAnnouncements,
  syncCorporateActions,
  syncFinancialResults,
  syncMarketIndicesAndFiiDii,
} from "../../src/screener/ingestion/exchangeFeeds.js";
import {
  syncIposAndCommodities,
  syncPhaseDMarketFeeds,
} from "../../src/screener/ingestion/phaseDFeeds.js";
import { syncDailyMarketNews } from "../../src/screener/ingestion/newsSync.js";

function freshnessWrites() {
  return mock.query.mock.calls.filter(([sql]) =>
    String(sql).includes("INSERT INTO dataset_freshness"),
  );
}
beforeEach(() => {
  vi.resetAllMocks();
  vi.stubGlobal("fetch", mock.fetch);
  vi.stubEnv("INDIAN_API_KEY", "never-transmitted-fixture");
  vi.stubEnv("INDIANAPI_KEY", "");
  mock.query.mockResolvedValue({ rows: [], rowCount: 0 });
  mock.fetch.mockImplementation(async () => new Response("", { status: 503 }));
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("provider evidence before scheduler success or freshness", () => {
  it("retains ambiguity in all Phase D components in a total upstream outage", async () => {
    const result = await syncPhaseDMarketFeeds();
    expect(result.failedFeeds.length + result.unconfirmedFeeds.length).toBe(
      Object.keys(result.counts).length,
    );
    expect(result.unconfirmedFeeds).toEqual(
      expect.arrayContaining([
        "mutualFunds",
        "optionContracts",
        "institutionalFlows",
        "sectorFpi",
      ]),
    );
    expect(result.failedFeeds).toEqual(
      expect.arrayContaining(["ipos", "commodities"]),
    );
    expect(result.failureReasons).toEqual({
      ipos: "PROVIDER_HTTP_FAILURE_HTTP_503",
      commodities: "PROVIDER_HTTP_FAILURE_HTTP_503",
    });
    expect(result.counts.mutualFunds).toBe(0);
    expect(mock.fetch).toHaveBeenCalled();
  });
  it("records sanitized independent provider denials without treating denial as expiry or writing data", async () => {
    mock.fetch
      .mockResolvedValueOnce(
        new Response("secret provider response", { status: 401 }),
      )
      .mockResolvedValueOnce(new Response("secret", { status: 402 }));
    const result = await syncIposAndCommodities();
    expect(result).toEqual({
      ipos: 0,
      commodities: 0,
      failureReasons: {
        ipos: "AUTHENTICATION_REJECTED_HTTP_401",
        commodities: "PAYMENT_REQUIRED_HTTP_402",
      },
    });
    expect(mock.query).not.toHaveBeenCalled();
    expect(JSON.stringify(result)).not.toContain("secret");
  });
  it("does not call IndianAPI without configured credentials and does not block other feeds", async () => {
    vi.stubEnv("INDIAN_API_KEY", "");
    const result = await syncPhaseDMarketFeeds();
    expect(result.failureReasons).toEqual({
      ipos: "CREDENTIALS_MISSING",
      commodities: "CREDENTIALS_MISSING",
    });
    expect(result.failedFeeds).toEqual(
      expect.arrayContaining(["ipos", "commodities"]),
    );
    expect(
      mock.fetch.mock.calls.some(([url]) =>
        String(url).includes("indianapi.in"),
      ),
    ).toBe(false);
    expect(mock.fetch).toHaveBeenCalled();
  });
  it("does not advance existing freshness or invent an observation date on unavailable core feeds", async () => {
    mock.query.mockResolvedValue({
      rows: [{ id: 1, symbol: "TCS", isin: "INE467B01029" }],
      rowCount: 1,
    });
    await expect(syncBulkAndBlockDeals()).rejects.toThrow("503");
    await expect(syncCorporateActions()).rejects.toThrow("503");
    await expect(syncCorporateAnnouncements()).rejects.toThrow("503");
    expect(await syncFinancialResults(1)).toEqual({
      updated: 0,
      asOf: null,
      incomplete: true,
    });
    expect(await syncMarketIndicesAndFiiDii()).toEqual({
      updated: 0,
      fiiNetBuyCr: null,
      diiNetBuyCr: null,
      incomplete: true,
    });
    expect(freshnessWrites()).toHaveLength(0);
  });
  it("does not stamp fresh when the provider returns an undated CSV or announcement", async () => {
    mock.query.mockResolvedValue({
      rows: [{ id: 1, symbol: "TCS", isin: "INE467B01029" }],
      rowCount: 1,
    });
    mock.fetch.mockImplementationOnce(
      async () =>
        new Response(
          "date,symbol,name,client,type,quantity,price\n31-FEB-2026,TCS,TCS,Client,BUY,10,100",
        ),
    );
    await expect(syncBulkAndBlockDeals()).rejects.toThrow(
      "no dated observations",
    );
    mock.fetch.mockImplementationOnce(async () =>
      Response.json([{ symbol: "TCS", desc: "Missing date" }]),
    );
    await expect(syncCorporateAnnouncements()).rejects.toThrow(
      "no dated observations",
    );
    expect(freshnessWrites()).toHaveLength(0);
  });
  it("uses observed dates for a valid archive including OCT and an ISO timestamp", async () => {
    mock.query.mockImplementation(async (sql: string) =>
      sql.includes("SELECT id, symbol FROM companies")
        ? { rows: [{ id: 1, symbol: "TCS" }], rowCount: 1 }
        : { rows: [], rowCount: 1 },
    );
    mock.fetch
      .mockImplementationOnce(
        async () =>
          new Response(
            "date,symbol,name,client,type,quantity,price\n30-OCT-2026,TCS,TCS,Client,BUY,10,100",
          ),
      )
      .mockImplementationOnce(
        async () =>
          new Response(
            "date,symbol,name,client,type,quantity,price\n2026-10-29T15:15:00,TCS,TCS,Client,BUY,10,100",
          ),
      );
    expect(await syncBulkAndBlockDeals()).toEqual({
      inserted: 2,
      asOf: "2026-10-30",
    });
    expect(freshnessWrites()[0]?.[1]?.[0]).toBe("2026-10-30");
  });
  it("does not treat an HTTP 200 challenge or a dateless news item as successful RSS", async () => {
    mock.fetch
      .mockImplementationOnce(
        async () => new Response("<html>Access denied</html>"),
      )
      .mockImplementationOnce(
        async () =>
          new Response(
            "<rss><channel><item><title>Test</title><link>https://example.invalid/item</link></item></channel></rss>",
          ),
      );
    expect(await syncDailyMarketNews()).toEqual({
      inserted: 0,
      failedFeeds: 2,
    });
    expect(
      mock.query.mock.calls.some(([sql]) =>
        String(sql).includes("INSERT INTO market_news"),
      ),
    ).toBe(false);
  });
});
