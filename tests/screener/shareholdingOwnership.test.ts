import { describe, expect, it } from "vitest";
import {
  parseShareholdingMaster,
  persistShareholdingMaster,
} from "../../src/screener/ingestion/shareholdingMaster.js";
import {
  comparableOwnershipDelta,
  verifiedOwnership,
} from "../../src/screener/domain/ownershipEvidence.js";
import { pool } from "../../src/screener/db/pool.js";

const company = {
  id: 1,
  symbol: "TEST",
  isin: "INE000TEST01",
  nseSymbol: "TEST-NSE",
};
const master = {
  symbol: "TEST-NSE",
  isin: company.isin,
  date: "29-SEP-2026",
  pr_and_prgrp: "50.000001",
  public_val: "49.999999",
};
const parse = (items: unknown) =>
  parseShareholdingMaster(items, [company], "2026-12-29");

describe("F50 ownership evidence", () => {
  it("accepts exact reported zero and legitimate non-quarter filing dates; fails closed on malformed and conflicting data", () => {
    expect(parse([master]).rows[0]).toMatchObject({
      period: "2026-09-29",
      promoter: "50.000001",
      totalPublic: "49.999999",
      digest: expect.stringMatching(/^[a-f0-9]{64}$/),
    });
    expect(
      parse([{ ...master, pr_and_prgrp: "0", public_val: "100%" }]).rows[0]
        ?.promoter,
    ).toBe("0.000000");
    for (const bad of [
      { public_val: null },
      { public_val: "--" },
      { public_val: "50.1234567" },
      { public_val: -1 },
      { public_val: 101 },
      { date: "31-SEP-2026" },
      { date: "30-DEC-2026" },
      { isin: "DIFFERENT" },
      { symbol: "DIFFERENT" },
      { public_val: 90 },
    ]) {
      expect(parse([{ ...master, ...bad }])).toEqual({ rows: [], excluded: 1 });
    }
    expect(parse([master, master])).toMatchObject({ excluded: 1 });
    expect(parse([master, { ...master, public_val: "49" }])).toEqual({
      rows: [],
      excluded: 2,
    });
  });
  it("does not compare legacy or cross-security measures, but retains observed zero", () => {
    const row = (quarter_end: string, value: string, isin = company.isin) => ({
      quarter_end,
      fii_holding: value,
      ownership_evidence: {
        FII: {
          holding_percent: value,
          security_isin: isin,
          source: "ISSUER_SHP_XBRL",
          period_end: quarter_end,
        },
      },
    });
    const a = row("2026-09-30", "0"),
      b = row("2026-06-30", "2.000001");
    expect(verifiedOwnership(a, "FII")?.value.toNumber()).toBe(0);
    expect(comparableOwnershipDelta(a, b, "FII")).toBe(-2.000001);
    expect(
      comparableOwnershipDelta(a, { ...b, ownership_evidence: {} }, "FII"),
    ).toBeNull();
    expect(
      comparableOwnershipDelta(a, row("2026-06-30", "2", "OTHER"), "FII"),
    ).toBeNull();
    expect(verifiedOwnership({ ...a, fii_holding: "1" }, "FII")).toBeNull();
    expect(verifiedOwnership({ fii_holding: "0" }, "FII")).toBeNull();
  });
  it("preserves raw legacy data, separates total and subset, suppresses conflict and is idempotent in Postgres", async () => {
    const url = new URL(process.env.DATABASE_URL ?? "");
    if (
      !["127.0.0.1", "localhost", "[::1]"].includes(url.hostname) ||
      url.pathname !== "/rhea_screener"
    )
      throw new Error("Isolated database required");
    const c = await pool.connect();
    try {
      await c.query("BEGIN");
      const issuer = (
        await c.query("SELECT id,symbol,isin FROM companies WHERE symbol='TCS'")
      ).rows[0];
      const period = "2026-09-29";
      expect(issuer).toBeTruthy();
      await c.query(
        `INSERT INTO shareholding_patterns(company_id,quarter_end,quarter_name,promoter_holding,public_holding,fii_holding,dii_holding,source,as_of)
        VALUES ($1,$2,'Audit fixture',50,30.09,10,0,'NSE_SHP',$2)`,
        [issuer.id, period],
      );
      const read = async () =>
        (
          await c.query(
            "SELECT * FROM shareholding_patterns_resolved WHERE company_id=$1 AND quarter_end=$2",
            [issuer.id, period],
          )
        ).rows[0];
      expect(await read()).toMatchObject({
        public_holding: null,
        public_total_holding: null,
        fii_holding: null,
        legacy_reported: {
          basis: "UNVERIFIED_LEGACY",
          public_holding: 30.09,
          dii_holding: 0,
        },
      });
      const input = parseShareholdingMaster(
        [
          {
            ...master,
            symbol: issuer.symbol,
            isin: issuer.isin,
            pr_and_prgrp: "50",
            public_val: "50",
          },
        ],
        [issuer],
        "2026-12-29",
      ).rows;
      expect(input).toHaveLength(1);
      await persistShareholdingMaster(c, input);
      const snapshot = await read();
      expect(snapshot).toMatchObject({
        public_total_holding: "50.000000",
        public_non_institutional_holding: null,
        public_holding: null,
        dii_holding: null,
      });
      await persistShareholdingMaster(c, input);
      expect(await read()).toEqual(snapshot);
      await c.query(
        `INSERT INTO shareholding_ownership_evidence(company_id,quarter_end,measure,holding_percent,security_isin,source,source_url,source_sha256,digest_kind,reviewed_by)
        VALUES ($1,$2,'PUBLIC_NON_INSTITUTIONAL',30.09,$3,'ISSUER_SHP_XBRL','https://example.invalid/test',$4,'ORIGINAL_DOCUMENT','LOCAL_TEST')`,
        [issuer.id, period, issuer.isin, "a".repeat(64)],
      );
      expect(await read()).toMatchObject({
        public_total_holding: "50.000000",
        public_non_institutional_holding: "30.090000",
        public_ownership_conflict: false,
        legacy_reported: snapshot.legacy_reported,
      });
      await c.query(
        "UPDATE shareholding_ownership_evidence SET holding_percent=51 WHERE company_id=$1 AND quarter_end=$2 AND measure='PUBLIC_NON_INSTITUTIONAL'",
        [issuer.id, period],
      );
      expect(await read()).toMatchObject({
        public_total_holding: "50.000000",
        public_non_institutional_holding: null,
        public_ownership_conflict: true,
      });
    } finally {
      await c.query("ROLLBACK");
      c.release();
    }
  });
});
