import { describe, it, expect } from "vitest";
import { execFileSync, spawnSync } from "child_process";
import fs from "fs";
import os from "os";
import path from "path";
import {
  computeBeneishComponents,
  computeDupontDecomposition,
  computeReverseDcfSensitivity,
} from "../../src/screener/analytics/ratios.js";

describe("Agent C: Beneish 8-Component, DuPont & Reverse DCF Analytics", () => {
  it("computes all 8 Beneish M-Score components and DuPont ROE decomposition", () => {
    const prev = {
      sales: "100000",
      material_cost: "40000",
      other_expenses: "15000",
      depreciation: "4000",
      net_profit: "15000",
      equity_capital: "1000",
      reserves: "49000",
      borrowings: "5000",
      other_liabilities: "15000",
      total_assets: "70000",
      fixed_assets: "20000",
      investments: "10000",
      other_assets: "40000",
      cf_operating: "16000",
    };
    const curr = {
      sales: "115000",
      material_cost: "45000",
      other_expenses: "17000",
      depreciation: "4500",
      net_profit: "18000",
      equity_capital: "1000",
      reserves: "60000",
      borrowings: "4000",
      other_liabilities: "16000",
      total_assets: "81000",
      fixed_assets: "22000",
      investments: "12000",
      other_assets: "47000",
      cf_operating: "19500",
    };
    const beneish = computeBeneishComponents(curr, prev);
    expect(beneish.sgi).toBeGreaterThan(1);
    expect(typeof beneish.dsri).toBe("number");
    expect(typeof beneish.tata).toBe("number");
    expect(Number.isFinite(beneish.mScore)).toBe(true);

    const dupont = computeDupontDecomposition(curr);
    expect(dupont.netProfitMarginPct).toBeCloseTo(15.65, 1);
    expect(dupont.assetTurnover).toBeCloseTo(1.42, 1);
    expect(dupont.roePct).toBeGreaterThan(25);
  });

  it("computes 5x5 Reverse DCF WACC x Growth sensitivity matrix", () => {
    const matrix = computeReverseDcfSensitivity(150, 18);
    expect(matrix.waccRates).toEqual([10, 11, 12, 13, 14]);
    expect(matrix.growthRates).toEqual([4, 8, 12, 16, 20]);
    expect(matrix.values.length).toBe(5);
    expect(matrix.values[0]!.length).toBe(5);
    expect(matrix.values[0]![4]!).toBeGreaterThan(matrix.values[4]![0]!);
  });
});

function registerAgentFECases1() {
  it("passes offline alert and holiday remediation regressions", () => {
    execFileSync(
      "python",
      ["-m", "unittest", "discover", "-s", "pipeline/tests", "-v"],
      {
        stdio: "pipe",
      },
    );
  });

  it("skips exchange holidays cleanly with SKIPPED_HOLIDAY (2026-11-24)", () => {
    const out = execFileSync(
      "python",
      ["pipeline/ingest.py", "--date", "2026-11-24"],
      { encoding: "utf-8" },
    );
    expect(out).toContain("Skipping 2026-11-24");
    const staged = JSON.parse(
      fs.readFileSync("data/staging/latest_ingest.json", "utf-8"),
    );
    expect(staged.status).toBe("SKIPPED_HOLIDAY");
  });

  it("exits non-zero on corrupt Bhavcopy CSV", () => {
    const tmpCsv = path.join(os.tmpdir(), `corrupt_bhavcopy_${Date.now()}.csv`);
    fs.writeFileSync(tmpCsv, "SYMBOL,OPEN\nTCS,4100\n", "utf-8");
    let failed = false;
    try {
      execFileSync(
        "python",
        ["pipeline/ingest.py", "--date", "2026-11-25", "--input", tmpCsv],
        { stdio: "pipe" },
      );
    } catch {
      failed = true;
    } finally {
      fs.unlinkSync(tmpCsv);
    }
    expect(failed).toBe(true);
  });

  it("blocks publish when validation fails on >20% unexplained price move", () => {
    const tmpStaging = path.join(os.tmpdir(), `bad_staging_${Date.now()}.json`);
    fs.writeFileSync(
      tmpStaging,
      JSON.stringify({
        status: "INGESTED",
        trade_date: "2026-11-25",
        source: "NSE_BHAVCOPY",
        records: [
          {
            symbol: "FAKECO",
            close: "200.00",
            prev_close: "100.00",
            volume: "1000",
            trade_date: "2026-11-25",
            source: "NSE_BHAVCOPY",
            as_of: "2026-11-25",
          },
        ],
      }),
      "utf-8",
    );
    let valFailed = false;
    try {
      execFileSync(
        "python",
        ["pipeline/validate.py", "--staging", tmpStaging],
        { stdio: "pipe" },
      );
    } catch {
      valFailed = true;
    } finally {
      fs.unlinkSync(tmpStaging);
    }
    expect(valFailed).toBe(true);

    let pubFailed = false;
    try {
      execFileSync("python", ["pipeline/publish.py"], { stdio: "pipe" });
    } catch {
      pubFailed = true;
    }
    expect(pubFailed).toBe(true);
  });

  it("detects stale dataset in check_freshness.py and skips holidays in backfill.py", () => {
    const tmpStatus = path.join(os.tmpdir(), `stale_status_${Date.now()}.json`);
    fs.writeFileSync(
      tmpStatus,
      JSON.stringify({
        datasets: {
          prices: {
            last_updated: "2020-01-01T00:00:00+05:30",
            as_of: "2020-01-01",
            status: "FRESH",
          },
        },
      }),
      "utf-8",
    );
    let staleDetected = false;
    try {
      execFileSync(
        "python",
        ["pipeline/check_freshness.py", "--status-file", tmpStatus],
        { stdio: "pipe" },
      );
    } catch {
      staleDetected = true;
    } finally {
      fs.unlinkSync(tmpStatus);
    }
    expect(staleDetected).toBe(true);

    const bfOut = execFileSync(
      "python",
      [
        "pipeline/backfill.py",
        "--start",
        "2026-11-23",
        "--end",
        "2026-11-25",
        "--dry-run",
      ],
      {
        encoding: "utf-8",
      },
    );
    expect(bfOut).toContain("Found 2 trading day(s)");
  });
}

function registerAgentFECases2() {
  it("parses NSE UDiFF Bhavcopy format (TckrSymb/ClsPric) cleanly", () => {
    const tmpUdiff = path.join(os.tmpdir(), `udiff_bhavcopy_${Date.now()}.csv`);
    fs.writeFileSync(
      tmpUdiff,
      "TckrSymb,SctySrs,ISIN,OpnPric,HghPric,LwPric,ClsPric,PrvsClsgPric,TtlTradgVol,TradDt\nTCS,EQ,INE467B01029,4100.00,4150.00,4080.00,4120.50,4090.00,1950000,2026-11-25\n",
      "utf-8",
    );
    try {
      const out = execFileSync(
        "python",
        ["pipeline/ingest.py", "--date", "2026-11-25", "--input", tmpUdiff],
        {
          encoding: "utf-8",
        },
      );
      expect(out).toContain("Ingested 1 records");
      const staged = JSON.parse(
        fs.readFileSync("data/staging/latest_ingest.json", "utf-8"),
      );
      expect(staged.records[0].symbol).toBe("TCS");
      expect(staged.records[0].close).toBe("4120.50");
      expect(staged.records[0].delivery_qty).toBeNull();
      expect(staged.records[0].delivery_pct).toBeNull();
      expect(staged.source).toBe("LOCAL_BHAVCOPY_INPUT");
    } finally {
      fs.unlinkSync(tmpUdiff);
    }
  });

  it("blocks publishing fixture data and rejects a validation report for different staging bytes", () => {
    const staging = "data/staging/latest_ingest.json";
    const validation = path.join(
      os.tmpdir(),
      `bhavcopy_validation_${process.pid}.json`,
    );
    const env = {
      ...process.env,
      NSE_BHAVCOPY_LIVE: "0",
      DB_URL: "",
      DATABASE_URL: "",
    };
    try {
      execFileSync("python", ["pipeline/ingest.py", "--date", "2026-11-25"], {
        env,
      });
      const payload = JSON.parse(fs.readFileSync(staging, "utf-8"));
      expect(payload.source).toBe("MOCK_BHAVCOPY_FIXTURE");
      expect(
        payload.records.every(
          (record: { source: string }) => record.source === payload.source,
        ),
      ).toBe(true);
      execFileSync(
        "python",
        ["pipeline/validate.py", "--staging", staging, "--output", validation],
        { env },
      );

      const publishArgs = [
        "pipeline/publish.py",
        "--staging",
        staging,
        "--validation",
        validation,
      ];
      const fixture = spawnSync("python", publishArgs, {
        encoding: "utf-8",
        env,
      });
      expect(fixture.status).toBe(1);
      expect(fixture.stderr).toContain(
        "expected staged records from the exchange download",
      );

      fs.appendFileSync(staging, "\n");
      const changed = spawnSync("python", publishArgs, {
        encoding: "utf-8",
        env,
      });
      expect(changed.status).toBe(1);
      expect(changed.stderr).toContain("belongs to different staging data");
    } finally {
      fs.rmSync(validation, { force: true });
    }
  });
}

describe("Agent F & E: Python EOD Pipeline & Failure-Injection Tests", () => {
  registerAgentFECases1();
  registerAgentFECases2();
});
