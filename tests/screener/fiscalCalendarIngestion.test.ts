import { randomUUID } from "node:crypto";
import { describe, expect, it } from "vitest";
import { pool } from "../../src/screener/db/pool.js";
import { upsertNseXbrlFiling } from "../../src/screener/ingestion/exchangeFeeds.js";

const period = (id: string, start: string, end: string) =>
  `<x:context id="${id}"><x:entity><x:identifier scheme="test">ISSUER</x:identifier></x:entity><x:period><x:startDate>${start}</x:startDate><x:endDate>${end}</x:endDate></x:period></x:context>`;
const pnl = (id: string, sales: number) =>
  Object.entries({
    RevenueFromOperations: sales,
    Expenses: sales / 2,
    FinanceCosts: 0,
    DepreciationDepletionAndAmortisationExpense: 0,
    ProfitBeforeTax: sales / 2,
    ProfitLossForPeriod: sales / 2,
    BasicEarningsLossPerShareFromContinuingOperations: 5,
  })
    .map(
      ([tag, value]) =>
        `<f:${tag} contextRef="${id}" unitRef="${tag.startsWith("Basic") ? "EPS" : "INR"}">${value}</f:${tag}>`,
    )
    .join("");
function xml(
  end: string,
  start: string,
  yearEnd: string,
  comparisonStart: string,
  quarterStart: string,
  calendar = true,
) {
  return `<x:xbrl xmlns:x="http://www.xbrl.org/2003/instance" xmlns:f="urn:test:taxonomy" xmlns:i="http://www.xbrl.org/2003/iso4217">
  <x:unit id="INR"><x:measure>i:INR</x:measure></x:unit>
  <x:unit id="EPS"><x:divide><x:unitNumerator><x:measure>i:INR</x:measure></x:unitNumerator><x:unitDenominator><x:measure>x:shares</x:measure></x:unitDenominator></x:divide></x:unit>
  ${period("Q", quarterStart, end)}${period("A", comparisonStart, end)}
  ${calendar ? `<f:DateOfStartOfFinancialYear contextRef="Q">${start}</f:DateOfStartOfFinancialYear><f:DateOfEndOfFinancialYear contextRef="Q">${yearEnd}</f:DateOfEndOfFinancialYear>` : ""}
  ${pnl("Q", 100000000)}${pnl("A", 400000000)}</x:xbrl>`;
}
async function withIssuer(run: (id: number) => Promise<void>) {
  const db = new URL(process.env.DATABASE_URL ?? "");
  if (
    process.env.NODE_ENV !== "test" ||
    db.pathname !== "/rhea_screener" ||
    !(
      (db.hostname === "127.0.0.1" && db.port === "5433") ||
      (process.env.GITHUB_ACTIONS === "true" &&
        process.env.CI === "true" &&
        db.hostname === "localhost" &&
        db.port === "5432" &&
        db.username === "sportify_user")
    )
  )
    throw new Error("Disposable database required");
  const symbol = "FY" + randomUUID().slice(0, 8);
  const id = (
    await pool.query(
      `INSERT INTO companies (symbol,name,isin,sector,industry,current_price,high_52w,low_52w,market_cap,shares_outstanding)
    VALUES ($1,'Calendar fixture',$1,'Test','Test',1,1,1,1,1) RETURNING id`,
      [symbol],
    )
  ).rows[0].id;
  try {
    await run(id);
  } finally {
    await pool.query("DELETE FROM companies WHERE id=$1", [id]);
  }
}
async function rows(id: number) {
  return (
    await pool.query(
      "SELECT statement_type,fiscal_year,period_end::text,sales FROM financial_statements WHERE company_id=$1 ORDER BY statement_type,period_end",
      [id],
    )
  ).rows;
}
describe("F36 issuer calendar at actual financial statement writer", () => {
  it.each([
    ["31-MAR-2025", "2025-03-31", "2024-04-01", "2025-01-01"],
    ["30-SEP-2025", "2025-09-30", "2024-10-01", "2025-07-01"],
  ])(
    "imports only exact full calendar year and quarter for %s",
    async (date, end, start, qStart) => {
      await withIssuer(async (id) => {
        expect(
          await upsertNseXbrlFiling(
            id,
            { qe_Date: date, consolidated: "Standalone" },
            xml(end, start, end, start, qStart),
          ),
        ).toMatchObject({ updatedCount: 2 });
        expect(await rows(id)).toEqual([
          {
            statement_type: "annual",
            fiscal_year: 2025,
            period_end: end,
            sales: "40.00",
          },
          {
            statement_type: "quarterly",
            fiscal_year: 2025,
            period_end: end,
            sales: "10.00",
          },
        ]);
      });
    },
  );
  it("labels an April–June quarter by the issuer's September FY, not next March", async () => {
    await withIssuer(async (id) => {
      const report = xml(
        "2025-06-30",
        "2024-10-01",
        "2025-09-30",
        "2024-10-01",
        "2025-04-01",
      );
      expect(
        await upsertNseXbrlFiling(
          id,
          { qe_Date: "30-JUN-2025", consolidated: "Standalone" },
          report,
        ),
      ).toMatchObject({ updatedCount: 1 });
      expect(await rows(id)).toEqual([
        {
          statement_type: "quarterly",
          fiscal_year: 2025,
          period_end: "2025-06-30",
          sales: "10.00",
        },
      ]);
    });
  });
  it("keeps a six-month transition and six-month comparison out of annual/TTM rows", async () => {
    await withIssuer(async (id) => {
      const chosen = { qe_Date: "31-MAR-2025", consolidated: "Standalone" };
      const transition = xml(
        "2025-03-31",
        "2024-10-01",
        "2025-03-31",
        "2024-10-01",
        "2025-01-01",
      );
      expect(await upsertNseXbrlFiling(id, chosen, transition)).toMatchObject({
        updatedCount: 1,
      });
      expect(await rows(id)).toEqual([
        {
          statement_type: "quarterly",
          fiscal_year: 2025,
          period_end: "2025-03-31",
          sales: "10.00",
        },
      ]);
      const wrongDuration = xml(
        "2025-03-31",
        "2024-04-01",
        "2025-03-31",
        "2024-10-01",
        "2025-01-01",
      );
      expect(
        await upsertNseXbrlFiling(id, chosen, wrongDuration),
      ).toMatchObject({ updatedCount: 1 });
      expect((await rows(id)).length).toBe(1);
    });
  });
  it("rejects unknown/conflicting calendar and quarterly periods outside issuer FY", async () => {
    await withIssuer(async (id) => {
      const chosen = { qe_Date: "30-SEP-2025", consolidated: "Standalone" };
      const body = xml(
        "2025-09-30",
        "2025-09-01",
        "2026-08-31",
        "2024-10-01",
        "2025-07-01",
      );
      expect(await upsertNseXbrlFiling(id, chosen, body)).toMatchObject({
        updatedCount: 0,
      });
      const unknown = xml(
        "2025-09-30",
        "2024-10-01",
        "2025-09-30",
        "2024-10-01",
        "2025-07-01",
        false,
      );
      expect(await upsertNseXbrlFiling(id, chosen, unknown)).toMatchObject({
        updatedCount: 0,
      });
      const conflict = xml(
        "2025-09-30",
        "2024-10-01",
        "2025-09-30",
        "2024-10-01",
        "2025-07-01",
      ).replace(
        "</x:xbrl>",
        '<f:DateOfEndOfFinancialYear contextRef="Q">2026-09-30</f:DateOfEndOfFinancialYear></x:xbrl>',
      );
      expect(await upsertNseXbrlFiling(id, chosen, conflict)).toMatchObject({
        updatedCount: 0,
      });
      expect(await rows(id)).toEqual([]);
    });
  });
});
