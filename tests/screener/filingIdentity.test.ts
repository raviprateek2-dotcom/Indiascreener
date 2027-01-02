import { randomUUID } from "node:crypto";
import { describe, expect, it } from "vitest";
import { pool } from "../../src/screener/db/pool.js";
import { migrateFilingIdentity } from "../../src/screener/db/migrate_v16_filing_identity.js";
import {
  insertExchangeFiling,
  NSE_ANNOUNCEMENTS_PORTAL,
} from "../../src/screener/ingestion/filingIdentity.js";

async function withIssuer(
  run: (issuer: number) => Promise<void>,
): Promise<void> {
  const url = new URL(process.env.DATABASE_URL ?? "");
  if (
    !["127.0.0.1", "localhost", "[::1]"].includes(url.hostname) ||
    url.pathname !== "/rhea_screener"
  ) {
    throw new Error("Disposable local database required");
  }
  const symbol = "F" + randomUUID().slice(0, 8);
  const result = await pool.query(
    `INSERT INTO companies (symbol,name,isin,sector,industry,current_price,high_52w,low_52w,market_cap,shares_outstanding)
       VALUES ($1,'Local filing identity test',$1,'Test','Test',1,1,1,1,1) RETURNING id`,
    [symbol],
  );
  const issuer: number = result.rows[0].id;
  try {
    await run(issuer);
  } finally {
    await pool.query("DELETE FROM companies WHERE id=$1", [issuer]);
  }
}

describe("F65/F67 exchange filing identity", () => {
  it("runs V16 idempotently without changing existing filing rows", async () => {
    const url = new URL(process.env.DATABASE_URL ?? "");
    if (
      !["127.0.0.1", "localhost", "[::1]"].includes(url.hostname) ||
      url.pathname !== "/rhea_screener"
    ) {
      throw new Error("Disposable local database required");
    }
    const before = (
      await pool.query("SELECT count(*)::int AS n FROM documents_and_filings")
    ).rows[0].n;
    await migrateFilingIdentity();
    await migrateFilingIdentity();
    expect(
      (await pool.query("SELECT count(*)::int AS n FROM documents_and_filings"))
        .rows[0].n,
    ).toBe(before);
  });
  it("retains different attachments with the same title/date and deduplicates concurrent exact replays", async () => {
    await withIssuer(async (companyId) => {
      const one = {
        companyId,
        category: "ANNOUNCEMENT",
        title: "Local report",
        date: "2025-09-30",
        url: "https://example.invalid/first.xml",
        sizeMb: null,
      };
      const two = { ...one, url: "https://example.invalid/second.xml" };
      const results = await Promise.all([
        insertExchangeFiling(one),
        insertExchangeFiling(one),
        insertExchangeFiling(two),
        insertExchangeFiling(two),
      ]);
      expect(results.reduce((a, b) => a + b, 0)).toBe(2);
      expect(
        await insertExchangeFiling({
          ...one,
          title: "Renamed report",
          category: "ANNUAL_REPORT",
        }),
      ).toBe(0);
      const docs = await pool.query(
        "SELECT url,title,file_size_mb,source,as_of::text FROM documents_and_filings WHERE company_id=$1 ORDER BY url",
        [companyId],
      );
      expect(docs.rows).toEqual(
        [one, two].map((row) => ({
          url: row.url,
          title: row.title,
          file_size_mb: null,
          source: "EXCHANGE_FILINGS",
          as_of: row.date,
        })),
      );
      // A separate writer cannot bypass the constraint.
      await expect(
        pool.query(
          `INSERT INTO documents_and_filings(company_id,category,title,date,url) VALUES($1,'ANNOUNCEMENT','Different title',$2,$3)`,
          [companyId, one.date, one.url],
        ),
      ).rejects.toMatchObject({ code: "23505" });
    });
  });
  it("retains different titles for the generic exchange list page without treating it as a unique attachment", async () => {
    await withIssuer(async (companyId) => {
      const one = {
        companyId,
        category: "ANNOUNCEMENT",
        title: "Report A",
        date: "2025-09-30",
        url: NSE_ANNOUNCEMENTS_PORTAL,
        sizeMb: 0,
      };
      const two = { ...one, title: "Report B" };
      const results = await Promise.all([
        insertExchangeFiling(one),
        insertExchangeFiling(one),
        insertExchangeFiling(two),
        insertExchangeFiling(two),
      ]);
      expect(results.reduce((a, b) => a + b, 0)).toBe(2);
      expect(await insertExchangeFiling({ ...one, date: "2025-10-01" })).toBe(
        1,
      );
      const docs = await pool.query(
        "SELECT date::text,title FROM documents_and_filings WHERE company_id=$1 ORDER BY date,title",
        [companyId],
      );
      expect(docs.rows).toEqual([
        { date: one.date, title: one.title },
        { date: two.date, title: two.title },
        { date: "2025-10-01", title: one.title },
      ]);
    });
  });
});
