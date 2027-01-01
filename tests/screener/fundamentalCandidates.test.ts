import { randomUUID } from "node:crypto";
import { describe, expect, it } from "vitest";
import { pool } from "../../src/screener/db/pool.js";
import {
  selectFundamentalCandidates,
  recordFundamentalAttempt,
} from "../../src/screener/ingestion/fundamentalCandidates.js";

describe("fundamentals candidate SQL", () => {
  it("selects a newly price-updated issuer with no statements, then rotates after a durable attempt", async () => {
    const url = new URL(process.env.DATABASE_URL ?? "");
    if (
      !["127.0.0.1", "localhost", "[::1]"].includes(url.hostname) ||
      url.pathname !== "/rhea_screener"
    ) {
      throw new Error("Disposable local database required");
    }
    const symbol = "F" + randomUUID().substring(0, 8);
    const { rows } = await pool.query<{ id: number }>(
      `INSERT INTO companies(symbol,name,isin,sector,industry,current_price,high_52w,low_52w,market_cap,shares_outstanding,updated_at)
       VALUES($1,'Test issuer',$1,'Test','Test',1,1,1,9999999999999999,1,CURRENT_TIMESTAMP) RETURNING id`,
      [symbol],
    );
    const companyId = rows[0]!.id;
    const executionId = randomUUID();
    try {
      expect(
        (await selectFundamentalCandidates(100)).map((row) => row.id),
      ).toContain(companyId);
      await recordFundamentalAttempt({
        companyId,
        executionId,
        statementsWritten: 0,
        ratingsWritten: 0,
        status: "FAILED",
      });
      expect(
        (await selectFundamentalCandidates(100)).map((row) => row.id),
      ).not.toContain(companyId);
      const details = await pool.query(
        `SELECT status,row_count FROM ingestion_runs WHERE stage='FUNDAMENTALS_COMPANY' AND metadata->>'executionId'=$1`,
        [executionId],
      );
      expect(details.rows).toEqual([{ status: "FAILED", row_count: 0 }]);
    } finally {
      await pool.query(
        "DELETE FROM ingestion_runs WHERE stage='FUNDAMENTALS_COMPANY' AND metadata->>'executionId'=$1",
        [executionId],
      );
      await pool.query("DELETE FROM companies WHERE id=$1", [companyId]);
    }
  });
});
