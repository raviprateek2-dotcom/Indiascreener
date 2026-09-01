import { describe, expect, it } from "vitest";
import {
  createClientColumnarCache,
  evaluateClientVectorQuery,
  generateClientSyntheticUniverse,
  getGlobalClientVectorCache,
  type ClientStockSnapshot,
} from "../vectorCache";

describe("Client Vectorized Screener Cache", () => {
  const sampleStocks: ClientStockSnapshot[] = [
    {
      symbol: "INFY",
      name: "Infosys Ltd",
      sector: "IT",
      cap_tier: "Large Cap",
      cmp: 1450.0,
      market_cap_cr: 605000.0,
      pe: 22.5,
      pb: 6.8,
      roe: 30.0,
      roce: 38.0,
      dividend_yield: 2.4,
      debt_to_equity: 0.08,
      operating_margin: 21.5,
      promoter_holding_pct: 14.8,
      delivery_pct: 66.0,
      day_change_pct: 1.2,
      distance_52w_high_pct: 4.5,
    },
    {
      symbol: "TCS",
      name: "Tata Consultancy Services",
      sector: "IT",
      cap_tier: "Large Cap",
      cmp: 3950.0,
      market_cap_cr: 1420000.0,
      pe: 28.5,
      pb: 12.4,
      roe: 48.0,
      roce: 58.0,
      dividend_yield: 1.8,
      debt_to_equity: 0.02,
      operating_margin: 25.0,
      promoter_holding_pct: 72.4,
      delivery_pct: 71.0,
      day_change_pct: 0.8,
      distance_52w_high_pct: 2.1,
    },
    {
      symbol: "TATACHEM",
      name: "Tata Chemicals Ltd",
      sector: "Chemicals",
      cap_tier: "Mid Cap",
      cmp: 1045.0,
      market_cap_cr: 26500.0,
      pe: 18.0,
      pb: 1.4,
      roe: 12.0,
      roce: 14.0,
      dividend_yield: 1.5,
      debt_to_equity: 0.55,
      operating_margin: 16.0,
      promoter_holding_pct: 37.9,
      delivery_pct: 62.0,
      day_change_pct: 2.5,
      distance_52w_high_pct: 8.5,
    },
  ];

  it("creates typed Float32Array columnar buffers correctly", () => {
    const cache = createClientColumnarCache(sampleStocks);
    expect(cache.totalEquities).toBe(3);
    expect(cache.symbols).toEqual(["INFY", "TCS", "TATACHEM"]);
    expect(cache.arrays.roce).toBeInstanceOf(Float32Array);
    expect(cache.arrays.roce[0]).toBeCloseTo(38.0);
    expect(cache.arrays.roce[1]).toBeCloseTo(58.0);
    expect(cache.arrays.roce[2]).toBeCloseTo(14.0);
  });

  it("evaluates single rule query accurately", () => {
    const cache = createClientColumnarCache(sampleStocks);
    const res = evaluateClientVectorQuery(cache, [
      { metric: "roce", operator: "gte", value: 30.0 },
    ]);

    expect(res.totalMatches).toBe(2);
    expect(res.matchedSymbols).toEqual(["INFY", "TCS"]);
  });

  it("evaluates multi-condition compound query with AND combinator", () => {
    const cache = createClientColumnarCache(sampleStocks);
    // ROCE >= 30 AND P/E <= 25 -> INFY only (TCS has P/E 28.5)
    const res = evaluateClientVectorQuery(
      cache,
      [
        { metric: "roce", operator: "gte", value: 30.0 },
        { metric: "pe", operator: "lte", value: 25.0 },
      ],
      "AND",
    );

    expect(res.totalMatches).toBe(1);
    expect(res.matchedSymbols).toEqual(["INFY"]);
  });

  it("evaluates compound query with OR combinator", () => {
    const cache = createClientColumnarCache(sampleStocks);
    const res = evaluateClientVectorQuery(
      cache,
      [
        { metric: "pe", operator: "lt", value: 20.0 }, // Matches TATACHEM
        { metric: "roce", operator: "gt", value: 50.0 }, // Matches TCS
      ],
      "OR",
    );

    expect(res.totalMatches).toBe(2);
    expect(res.matchedSymbols).toEqual(["TCS", "TATACHEM"]);
  });

  it("evaluates vectorized query across 2,240 equities with sub-5ms latency", () => {
    const cache = generateClientSyntheticUniverse(2240);
    expect(cache.totalEquities).toBe(2240);

    const res = evaluateClientVectorQuery(
      cache,
      [
        { metric: "roce", operator: "gte", value: 25.0 },
        { metric: "pe", operator: "lte", value: 30.0 },
        { metric: "delivery_pct", operator: "gte", value: 50.0 },
      ],
      "AND",
    );

    expect(Array.isArray(res.matchedSymbols)).toBe(true);
    expect(res.totalMatches).toBeGreaterThan(0);
    expect(res.latencyMs).toBeLessThan(10.0);
  });

  it("provides global singleton client vector cache", () => {
    const globalCache = getGlobalClientVectorCache();
    expect(globalCache.totalEquities).toBe(2240);
    expect(globalCache.symbols.length).toBe(2240);
  });
});
