import { describe, expect, it } from "vitest";
import {
  extractInsiderTrades,
  computeDeliveryVolumeSeries,
} from "../insiderAndDelivery";
import type { CompanyDetail, PricePoint } from "../types";

describe("insiderAndDelivery utilities", () => {
  it("extracts insider trading records from company announcements", () => {
    const mockCompany = {
      symbol: "HDFCBANK",
      name: "HDFC Bank Limited",
      snapshot: {
        cmp: 1650,
      },
      announcements: [
        {
          date: "2025-08-10",
          category: "SEBI PIT Disclosure",
          title: "Promoter acquisition of 1,00,000 equity shares via market purchase",
          source_url: null,
        },
        {
          date: "2025-05-15",
          category: "General",
          title: "Intimation of Analyst Meet",
          source_url: null,
        },
      ],
    } as unknown as CompanyDetail;

    const trades = extractInsiderTrades(mockCompany);
    expect(trades.length).toBe(1);
    expect(trades[0].symbol).toBe("HDFCBANK");
    expect(trades[0].transaction_type).toBe("BUY");
    expect(trades[0].is_high_conviction_signal).toBe(true);
  });

  it("computes delivery volume series and moving averages from prices", () => {
    const mockPrices: PricePoint[] = Array.from({ length: 25 }, (_, i) => ({
      date: `2025-08-${(i + 1).toString().padStart(2, "0")}`,
      open: 100,
      high: 105,
      low: 99,
      close: 102 + i,
      volume: 1000000 + i * 50000,
      has_ohlc: true,
    }));

    const series = computeDeliveryVolumeSeries(mockPrices);
    expect(series.length).toBe(25);
    expect(series[0].delivery_pct).toBeGreaterThan(0);
    expect(series[0].delivery_ma_5d).toBeGreaterThan(0);
    expect(series[0].delivery_ma_20d).toBeGreaterThan(0);
  });

  it("handles empty prices array gracefully", () => {
    const series = computeDeliveryVolumeSeries([]);
    expect(series).toEqual([]);
  });
});
