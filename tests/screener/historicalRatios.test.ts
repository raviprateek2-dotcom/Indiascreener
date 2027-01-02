import { describe, expect, it } from "vitest";
import { historicalRatiosForStatement } from "../../src/screener/analytics/historicalRatios.js";

describe("historical ratio evidence", () => {
  it("uses disclosed balances and explicit PBT/interest; does not manufacture working-capital days", () => {
    const data = historicalRatiosForStatement({
      period_end: new Date("2025-03-31T00:00:00Z"),
      sales: "200",
      operating_profit: "35",
      net_profit: "20",
      profit_before_tax: "30",
      interest: "5",
      equity_capital: "20",
      reserves: "30",
      borrowings: "20",
      total_assets: "100",
      other_assets: "80",
      other_liabilities: "40",
      material_cost: "30",
    });
    expect(data).toMatchObject({
      periodEnd: "2025-03-31",
      roce: 50,
      roe: 40,
      roa: 20,
      npmPercent: 10,
      assetTurnover: 2,
      opmPercent: 17.5,
      debtorDays: null,
      inventoryDays: null,
      daysPayable: null,
      cashConversionCycle: null,
      workingCapitalDays: null,
    });
  });
  it("keeps actual zero distinct from unavailable and rejects invalid denominators", () => {
    expect(
      historicalRatiosForStatement({
        sales: 100,
        operating_profit: 0,
        net_profit: 0,
        total_assets: 10,
      }),
    ).toMatchObject({
      roa: 0,
      npmPercent: 0,
      opmPercent: 0,
      roe: null,
      roce: null,
    });
    expect(
      historicalRatiosForStatement({
        sales: 0,
        total_assets: 0,
        net_profit: 5,
        equity_capital: 0,
        reserves: -5,
      }),
    ).toMatchObject({
      roa: null,
      npmPercent: null,
      assetTurnover: null,
      roe: null,
      opmPercent: null,
    });
  });
});
