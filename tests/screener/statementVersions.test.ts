import { randomUUID } from "node:crypto";
import { describe, expect, it } from "vitest";
import { pool } from "../../src/screener/db/pool.js";
import { migrateStatementVersions } from "../../src/screener/db/migrate_v13_statement_versions.js";

async function ledgerCount(sql: string): Promise<string> {
  const c = await pool.connect();
  try {
    await c.query("BEGIN READ ONLY");
    await c.query("SET LOCAL statement_timeout = '30s'");
    return (await c.query(sql)).rows[0].count;
  } finally {
    await c.query("ROLLBACK");
    c.release();
  }
}

describe("F38 immutable statement history", () => {
  it("keeps three versions, supports system-known cutoffs, and does not invent filing dates", async () => {
    const url = new URL(process.env.DATABASE_URL ?? "");
    if (
      !["127.0.0.1", "localhost", "[::1]"].includes(url.hostname) ||
      url.pathname !== "/rhea_screener"
    )
      throw new Error("Disposable local database required");
    const c = await pool.connect();
    try {
      await c.query("BEGIN");
      const code = "TESTV" + randomUUID().slice(0, 7);
      const { id } = (
        await c.query(
          `INSERT INTO companies(symbol,name,isin,sector,industry,current_price,high_52w,low_52w,market_cap,shares_outstanding)
        VALUES($1,'Test correction history',$1,'Test','Test',1,1,1,1,1) RETURNING id`,
          [code],
        )
      ).rows[0];
      const { id: statementId } = (
        await c.query(
          `INSERT INTO financial_statements(company_id,statement_type,reporting_type,fiscal_year,period_end,period_name,net_profit,source)
        VALUES ($1,'annual','standalone',2025,'2025-03-31','Mar 2025',15,'LOCAL_TEST') RETURNING id`,
          [id],
        )
      ).rows[0];
      const cutoff = async () =>
        (await c.query("SELECT clock_timestamp()::text AS t")).rows[0].t;
      const initial = await cutoff();
      await c.query("SELECT pg_sleep(0.002)");
      await c.query(
        "UPDATE financial_statements SET net_profit=18, updated_at=clock_timestamp() WHERE id=$1",
        [statementId],
      );
      const firstAmendment = await cutoff();
      await c.query("SELECT pg_sleep(0.002)");
      await c.query(
        "UPDATE financial_statements SET net_profit=0, updated_at=clock_timestamp() WHERE id=$1",
        [statementId],
      );
      const lastAmendment = await cutoff();
      await c.query(
        "UPDATE financial_statements SET updated_at=clock_timestamp() WHERE id=$1",
        [statementId],
      );
      const versions = (
        await c.query(
          `SELECT event,row_snapshot->>'net_profit' AS profit, source_published_at, source_retrieved_at
        FROM financial_statement_versions WHERE statement_id=$1 ORDER BY version_id`,
          [statementId],
        )
      ).rows;
      expect(
        versions.map((v) => [
          v.event,
          v.profit,
          v.source_published_at,
          v.source_retrieved_at,
        ]),
      ).toEqual([
        ["INSERT", "15.00", null, null],
        ["UPDATE", "18.00", null, null],
        ["UPDATE", "0.00", null, null],
      ]);
      for (const [t, profit] of [
        [initial, "15.00"],
        [firstAmendment, "18.00"],
        [lastAmendment, "0.00"],
      ]) {
        const known = (
          await c.query(
            `SELECT row_snapshot->>'net_profit' AS profit FROM financial_statement_versions
           WHERE statement_id=$1 AND observed_at <= $2::timestamptz ORDER BY observed_at DESC, version_id DESC LIMIT 1`,
            [statementId, t],
          )
        ).rows[0];
        expect(known.profit).toBe(profit);
      }
      await c.query("DELETE FROM financial_statements WHERE id=$1", [
        statementId,
      ]);
      expect(
        (
          await c.query(
            "SELECT event FROM financial_statement_versions WHERE statement_id=$1 ORDER BY version_id DESC LIMIT 1",
            [statementId],
          )
        ).rows[0].event,
      ).toBe("DELETE");
      expect(
        (
          await c.query(
            "SELECT count(*) FROM financial_statement_versions WHERE statement_id=$1",
            [statementId],
          )
        ).rows[0].count,
      ).toBe("4");
    } finally {
      await c.query("ROLLBACK");
      c.release();
    }
  });
  it("is idempotent across reruns on a populated isolated database", async () => {
    const url = new URL(process.env.DATABASE_URL ?? "");
    if (
      !["127.0.0.1", "localhost", "[::1]"].includes(url.hostname) ||
      url.pathname !== "/rhea_screener"
    )
      throw new Error("Disposable local database required");
    const before = await ledgerCount(
      "SELECT count(*) FROM financial_statement_versions",
    );
    expect(Number(before)).toBeGreaterThan(0);
    await migrateStatementVersions();
    await migrateStatementVersions();
    expect(
      await ledgerCount("SELECT count(*) FROM financial_statement_versions"),
    ).toBe(before);
    expect(
      await ledgerCount(
        "SELECT count(*) FROM financial_statements f WHERE NOT EXISTS (SELECT 1 FROM financial_statement_versions v WHERE v.statement_id=f.id)",
      ),
    ).toBe("0");
  }, 300_000);
});
