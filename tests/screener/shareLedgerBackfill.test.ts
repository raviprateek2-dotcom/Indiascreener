import { createHash } from "node:crypto";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  parseShareManifest,
  stageShareCorrections,
  toExactCrores,
} from "../../src/screener/ingestion/shareLedgerBackfill.js";
import { pool } from "../../src/screener/db/pool.js";

function registerF52ExactShareCases1() {
  it("converts single shares and large integers to crores without floating point", () => {
    expect(toExactCrores("1")).toBe("0.0000001");
    expect(toExactCrores("10000001")).toBe("1.0000001");
    expect(toExactCrores("12345678901234567890123")).toBe(
      "1234567890123456.7890123",
    );
    for (const input of [
      "0",
      "-1",
      "1.5",
      "1e6",
      "01",
      "100000000000000000000000",
    ]) {
      expect(() => toExactCrores(input)).toThrow();
    }
  });

  it("requires a reviewed filing hash, approved source host, dates and unique ISINs", () => {
    const dir = mkdtempSync(join(tmpdir(), "share-filing-fixture-"));
    try {
      const sourceFile = join(dir, "filing.txt");
      const content = "Test fixture only — not a real issuer filing.";
      writeFileSync(sourceFile, content);
      const record = {
        isin: "INE000A01000",
        symbol: "TEST",
        shares: "10000001",
        effectiveDate: "2025-12-31",
        reviewedThrough: "2026-01-01",
        expectedPrice: "100.00",
        expectedMarketCap: "100.00",
        marketCapDisposition: "MATCHES_PRICE",
        source: "BSE_FILING",
        sourceUrl: "https://www.bseindia.com/fixture",
        sourceFile,
        sourceSha256: createHash("sha256").update(content).digest("hex"),
        filingReference: "Fixture page 1",
        reviewedBy: "Fixture reviewer",
      };
      expect(parseShareManifest([record])).toEqual([record]);
      expect(() =>
        parseShareManifest([{ ...record, sourceSha256: "a".repeat(64) }]),
      ).toThrow(/SHA-256/);
      expect(() =>
        parseShareManifest([
          { ...record, sourceUrl: "https://bseindia.com.example.org/fixture" },
        ]),
      ).toThrow(/approved/);
      expect(() =>
        parseShareManifest([{ ...record, reviewedThrough: "2025-02-30" }]),
      ).toThrow();
      expect(() => parseShareManifest([record, record])).toThrow(
        /Duplicate ISIN/,
      );
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("locks the reviewed company, preserves exact shares and rejects stale/duplicate inputs or later actions on Postgres", async () => {
    const url = new URL(process.env.DATABASE_URL ?? "");
    if (
      !["127.0.0.1", "localhost", "[::1]"].includes(url.hostname) ||
      url.pathname !== "/rhea_screener"
    )
      throw new Error("Fixture database only");
    const c = await pool.connect();
    try {
      await c.query("BEGIN");
      const row = await c.query<{ id: number }>(`INSERT INTO companies
        (symbol,name,isin,sector,industry,current_price,high_52w,low_52w,market_cap,shares_outstanding,as_of)
        VALUES ('F52-TEST','Test issuer','INE000A01000','Other','Other',100,100,100,100,0,'2026-01-01') RETURNING id`);
      const id = row.rows[0]!.id;
      const r = {
        isin: "INE000A01000",
        symbol: "F52-TEST",
        shares: "10000001",
        effectiveDate: "2025-12-31",
        reviewedThrough: "2026-01-01",
        expectedPrice: "100",
        expectedMarketCap: "100",
        marketCapDisposition: "MATCHES_PRICE" as const,
        source: "BSE_FILING" as const,
        sourceUrl: "https://www.bseindia.com/fixture",
        sourceFile: "fixture-only",
        sourceSha256: "a".repeat(64),
        filingReference: "Fixture page 1",
        reviewedBy: "Fixture reviewer",
      };
      await expect(
        stageShareCorrections(c, [{ ...r, expectedPrice: "99" }]),
      ).rejects.toThrow(/baseline/);
      await c.query(
        "INSERT INTO corporate_actions(company_id,action_type,ex_date) VALUES ($1,'SPLIT','2026-01-01')",
        [id],
      );
      await expect(stageShareCorrections(c, [r])).rejects.toThrow(
        /corporate action/,
      );
      await c.query("DELETE FROM corporate_actions WHERE company_id=$1", [id]);
      const result = await stageShareCorrections(c, [r]);
      expect(result[0]).toMatchObject({
        crores: "1.0000001",
        impliedMarketCap: "100.00",
        marketCapMatches: true,
        positiveClose: true,
      });
      expect(
        (
          await c.query(
            "SELECT shares_outstanding::text AS shares FROM companies WHERE id=$1",
            [id],
          )
        ).rows[0]?.shares,
      ).toBe("1.0000001");
      expect(
        (
          await c.query(
            "SELECT shares_outstanding::text AS shares, source_sha256 FROM company_share_history WHERE company_id=$1",
            [id],
          )
        ).rows[0],
      ).toMatchObject({ shares: "1.0000001", source_sha256: "a".repeat(64) });
      await expect(stageShareCorrections(c, [r])).rejects.toThrow(/baseline/);
    } finally {
      await c.query("ROLLBACK");
      c.release();
    }
  });
}

function registerF52ExactShareCases2() {
  it("upgrades legacy precision without losing the ratio view rows, indexes or existing grants", async () => {
    const url = new URL(process.env.DATABASE_URL ?? "");
    if (
      !["127.0.0.1", "localhost", "[::1]"].includes(url.hostname) ||
      url.pathname !== "/rhea_screener"
    )
      throw new Error("Fixture database only");
    const c = await pool.connect();
    try {
      await c.query("BEGIN");
      await c.query("SET LOCAL statement_timeout='120s'");
      const view = (
        await c.query<{ definition: string }>(
          "SELECT pg_get_viewdef('public.mv_company_ttm_ratios'::regclass,true) AS definition",
        )
      ).rows[0]!.definition;
      const indexes = (
        await c.query<{ definition: string }>(
          "SELECT pg_get_indexdef(indexrelid) AS definition FROM pg_index WHERE indrelid='public.mv_company_ttm_ratios'::regclass ORDER BY indexrelid",
        )
      ).rows;
      const count = (
        await c.query("SELECT count(*) AS n FROM mv_company_ttm_ratios")
      ).rows[0]?.n;
      await c.query(
        "DROP MATERIALIZED VIEW public.mv_company_ttm_ratios RESTRICT",
      );
      await c.query(
        "ALTER TABLE companies ALTER COLUMN shares_outstanding TYPE numeric(18,2)",
      );
      await c.query(
        "ALTER TABLE company_share_history ALTER COLUMN shares_outstanding TYPE numeric(18,2)",
      );
      await c.query(
        "CREATE MATERIALIZED VIEW public.mv_company_ttm_ratios AS " + view,
      );
      for (const index of indexes) await c.query(index.definition);
      await c.query("CREATE ROLE f52_fixture_reader NOLOGIN");
      await c.query(
        "GRANT SELECT ON mv_company_ttm_ratios TO f52_fixture_reader",
      );
      const sql = readFileSync(
        new URL("../../src/screener/db/share_precision.sql", import.meta.url),
        "utf8",
      );
      await c.query(sql);
      const columns = await c.query(
        "SELECT table_name,numeric_precision,numeric_scale FROM information_schema.columns WHERE table_schema='public' AND table_name IN ('companies','company_share_history') AND column_name='shares_outstanding' ORDER BY table_name",
      );
      expect(columns.rows).toEqual([
        { table_name: "companies", numeric_precision: 23, numeric_scale: 7 },
        {
          table_name: "company_share_history",
          numeric_precision: 23,
          numeric_scale: 7,
        },
      ]);
      expect(
        (await c.query("SELECT count(*) AS n FROM mv_company_ttm_ratios"))
          .rows[0]?.n,
      ).toBe(count);
      expect(
        (
          await c.query<{ definition: string }>(
            "SELECT pg_get_indexdef(indexrelid) AS definition FROM pg_index WHERE indrelid='public.mv_company_ttm_ratios'::regclass ORDER BY indexrelid",
          )
        ).rows,
      ).toEqual(indexes);
      expect(
        (
          await c.query(
            "SELECT has_table_privilege('f52_fixture_reader','public.mv_company_ttm_ratios','SELECT') AS allowed",
          )
        ).rows[0]?.allowed,
      ).toBe(true);
      await c.query(sql); // idempotence after exact scale is installed
      await c.query("SELECT public.refresh_company_ttm_ratios()");
    } finally {
      await c.query("ROLLBACK");
      c.release();
    }
  }, 120_000);
}

describe("F52 exact share-count corrections", () => {
  registerF52ExactShareCases1();
  registerF52ExactShareCases2();
});
