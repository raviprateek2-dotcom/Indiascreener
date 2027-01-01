import { describe, expect, it } from "vitest";
import { randomUUID } from "node:crypto";
import { pool } from "../../src/screener/db/pool.js";
import {
  parseIndianApiPayload,
  upsertIndianApiStatements,
} from "../../src/screener/ingestion/indianApiSync.js";
import { upsertNseXbrlFiling } from "../../src/screener/ingestion/exchangeFeeds.js";

function statement(
  tax: number,
  profit: number,
  debt: number | null,
  balance = 110,
) {
  return {
    Type: "Annual",
    EndDate: "2025-03-31",
    ReportingType: "Standalone",
    Currency: "INR",
    Unit: "crore",
    stockFinancialMap: {
      INC: [
        { key: "TotalRevenue", value: 100 },
        { key: "OperatingExpense", value: 50 },
        { key: "OperatingProfit", value: 50 },
        { key: "PBT", value: 45 },
        { key: "TaxExpense", value: tax },
        { key: "ProfitLossForPeriod", value: profit },
        { key: "EPS", value: 2 },
      ],
      BAL: [
        { key: "TotalAssets", value: 110 },
        {
          displayName: "Total Liabilities & Shareholders Equity",
          value: balance,
        },
        ...(debt === null ? [] : [{ key: "TotalDebt", value: debt }]),
      ],
    },
  };
}
function isolated() {
  const url = new URL(process.env.DATABASE_URL ?? "");
  if (
    !["127.0.0.1", "localhost", "[::1]"].includes(url.hostname) ||
    url.pathname !== "/rhea_screener"
  )
    throw new Error("Disposable local database required");
}
async function withIssuer(run: (id: number) => Promise<void>) {
  isolated();
  const symbol = "T" + randomUUID().slice(0, 8);
  const r = await pool.query(
    `INSERT INTO companies (symbol,name,isin,sector,industry,current_price,high_52w,low_52w,market_cap,shares_outstanding)
    VALUES ($1,'Local correction test',$1,'Test','Test',1,1,1,1,1) RETURNING id`,
    [symbol],
  );
  try {
    await run(r.rows[0].id);
  } finally {
    await pool.query("DELETE FROM companies WHERE id=$1", [r.rows[0].id]);
  }
}

describe("F35/F55 statement corrections", () => {
  it("preserves missing facts, measured zeros and tax credits; reconciles independent totals", () => {
    const row = parseIndianApiPayload({ financials: [statement(-5, 50, null)] })
      .annuals[0]!;
    expect(row).toMatchObject({
      writableBasis: "standalone",
      taxAmount: -5,
      taxPercent: -11.11,
      totalAssets: 110,
      totalLiabilities: 110,
      borrowings: null,
      otherAssets: null,
      otherLiabilities: null,
      cfNet: null,
    });
    expect(
      parseIndianApiPayload({ financials: [statement(0, 0, 0, 109)] })
        .annuals[0]!.writableBasis,
    ).toBeNull();
    const onlyAssets = statement(0, 0, 0);
    onlyAssets.stockFinancialMap.BAL.pop();
    onlyAssets.stockFinancialMap.BAL.pop();
    expect(
      parseIndianApiPayload({ financials: [onlyAssets] }).annuals[0],
    ).toMatchObject({ totalAssets: 110, totalLiabilities: null });
  });
  it("replays an amended IndianAPI row in Postgres and replaces obsolete nonzero/unknown values", async () => {
    await withIssuer(async (id) => {
      const first = parseIndianApiPayload({
        financials: [statement(10, 35, 25)],
      }).annuals;
      expect(await upsertIndianApiStatements(id, first, "annual")).toBe(1);
      const second = parseIndianApiPayload({
        financials: [statement(0, 0, null)],
      }).annuals;
      expect(await upsertIndianApiStatements(id, second, "annual")).toBe(1);
      const row = (
        await pool.query(
          "SELECT tax_amount,net_profit,borrowings,total_assets,total_liabilities FROM financial_statements WHERE company_id=$1",
          [id],
        )
      ).rows[0];
      expect(row).toEqual({
        tax_amount: "0.00",
        net_profit: "0.00",
        borrowings: null,
        total_assets: "110.00",
        total_liabilities: "110.00",
      });
      await pool.query(
        "UPDATE financial_statements SET source='NSE_XBRL' WHERE company_id=$1",
        [id],
      );
      expect(await upsertIndianApiStatements(id, first, "annual")).toBe(0);
    });
  });
  it("does not write unknown basis, period, or required XBRL facts as zero", async () => {
    await withIssuer(async (id) => {
      const xml =
        '<xbrli:xbrl xmlns:xbrli="http://www.xbrl.org/2003/instance"/>';
      expect(
        await upsertNseXbrlFiling(
          id,
          { qe_Date: "31-MAR-2025", consolidated: "Standalone" },
          xml,
        ),
      ).toMatchObject({ updatedCount: 0 });
      expect(
        await upsertNseXbrlFiling(id, { qe_Date: "31-MAR-2025" }, xml),
      ).toMatchObject({ updatedCount: 0 });
      expect(
        (
          await pool.query(
            "SELECT count(*) FROM financial_statements WHERE company_id=$1",
            [id],
          )
        ).rows[0].count,
      ).toBe("0");
    });
  });
});
