import { createHash, randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import type { Server } from "node:http";
import { describe, expect, it } from "vitest";
import { pool } from "../../src/screener/db/pool.js";
import { cache } from "../../src/screener/cache/redis.js";
import { createApp } from "../../src/screener/server/app.js";
import { runScheduledScreenAlerts } from "../../src/screener/worker/scheduledScreenAlerts.js";

const migration = readFileSync(
  new URL("../../src/screener/db/ratio_basis.sql", import.meta.url),
  "utf8",
);
const schema = readFileSync(
  new URL("../../src/screener/db/schema.sql", import.meta.url),
  "utf8",
);

function disposable() {
  const url = new URL(process.env.DATABASE_URL ?? "");
  if (
    !["127.0.0.1", "localhost", "[::1]"].includes(url.hostname) ||
    url.pathname !== "/rhea_screener" ||
    process.env.SCREENER_DISABLE_ON_DEMAND_INGESTION !== "1"
  ) {
    throw new Error("Disposable database and disabled ingestion required");
  }
}

const quarters = ["2023-12-31", "2024-03-31", "2024-06-30", "2024-09-30"];
const irregular = ["2023-12-31", "2024-01-31", "2024-06-30", "2024-09-30"];

function registerMigrationGolden() {
  it("keeps bootstrap and forward migration definitions identical; rebuild preserves indexes, grants, rows and refresh", async () => {
    disposable();
    const query = schema.match(
      /CREATE MATERIALIZED VIEW IF NOT EXISTS mv_company_ttm_ratios AS\n([\s\S]+?);\n\n-- Materialized View Index/,
    )?.[1];
    expect(query).toBeTruthy();
    expect(migration).toContain(
      `$serving$CREATE MATERIALIZED VIEW public.mv_company_ttm_ratios AS\n${query}$serving$`,
    );
    const c = await pool.connect();
    try {
      await c.query("BEGIN");
      // This disposable test rebuilds the full seeded universe twice.
      // Keep the application statement timeout unchanged outside this transaction.
      await c.query("SET LOCAL statement_timeout = '120s'");
      const indexes = (
        await c.query(
          "SELECT pg_get_indexdef(indexrelid) AS def FROM pg_index WHERE indrelid='public.mv_company_ttm_ratios'::regclass ORDER BY indexrelid",
        )
      ).rows;
      const count = (await c.query("SELECT count(*) n FROM companies")).rows[0]
        .n;
      // Construct a legacy-shaped materialized view (without V18 metadata),
      // preserving the eight actual existing index definitions.
      const legacyCols = (
        await c.query(
          "SELECT string_agg(quote_ident(attname),', ' ORDER BY attnum) AS cols FROM pg_attribute WHERE attrelid='public.mv_company_ttm_ratios'::regclass AND attnum>0 AND NOT attisdropped AND attname NOT IN ('reporting_basis','roe_profit_basis','roe_profit_period_end','roe_equity_period_end')",
        )
      ).rows[0].cols;
      await c.query(
        "DROP MATERIALIZED VIEW public.mv_company_ttm_ratios RESTRICT",
      );
      await c.query(
        `CREATE MATERIALIZED VIEW public.mv_company_ttm_ratios AS SELECT ${legacyCols} FROM (${query}) legacy`,
      );
      for (const index of indexes) await c.query(index.def);
      await c.query("CREATE ROLE f23_fixture_reader NOLOGIN");
      await c.query(
        "GRANT SELECT ON mv_company_ttm_ratios TO f23_fixture_reader",
      );
      await c.query(migration);
      expect(
        (await c.query("SELECT count(*) n FROM mv_company_ttm_ratios")).rows[0]
          .n,
      ).toBe(count);
      expect(
        (
          await c.query(
            "SELECT pg_get_indexdef(indexrelid) AS def FROM pg_index WHERE indrelid='public.mv_company_ttm_ratios'::regclass ORDER BY indexrelid",
          )
        ).rows,
      ).toEqual(indexes);
      expect(
        (
          await c.query(
            "SELECT has_table_privilege('f23_fixture_reader','public.mv_company_ttm_ratios','SELECT') AS allowed",
          )
        ).rows[0].allowed,
      ).toBe(true);
      await c.query(migration);
      await c.query("SELECT public.refresh_company_ttm_ratios()");
    } finally {
      await c.query("ROLLBACK");
      c.release();
    }
  }, 120_000);
}

const fixtures = [
  {
    name: "VALID",
    annual: 20,
    equity: 100,
    np: 10,
    dates: quarters,
    roe: "40.00",
    basis: "TTM",
    ttm: "40.00",
    pe: "10.00",
    opm: "20.00",
  },
  {
    name: "ZERO",
    annual: 20,
    equity: 100,
    np: 0,
    dates: quarters,
    roe: "0.00",
    basis: "TTM",
    ttm: "0.00",
    pe: "10.00",
    opm: "20.00",
  },
  {
    name: "MISSING",
    annual: 15,
    equity: 100,
    np: 10,
    dates: quarters.slice(1),
    roe: "15.00",
    basis: "ANNUAL",
    ttm: null,
    pe: null,
    opm: "15.00",
  },
  {
    name: "IRREG",
    annual: 15,
    equity: 100,
    np: 10,
    dates: irregular,
    roe: "15.00",
    basis: "ANNUAL",
    ttm: null,
    pe: null,
    opm: "15.00",
  },
  {
    name: "NEG",
    annual: 20,
    equity: -100,
    np: -5,
    dates: quarters,
    roe: null,
    basis: null,
    ttm: "-20.00",
    pe: "10.00",
    opm: "20.00",
  },
  {
    name: "LOSS",
    annual: 20,
    equity: 100,
    np: -5,
    dates: quarters,
    roe: "-20.00",
    basis: "TTM",
    ttm: "-20.00",
    pe: "10.00",
    opm: "20.00",
  },
];

async function seedFixtures(
  prefix: string,
  id: string,
  marketCap: number,
  ids: number[],
) {
  for (const [i, f] of fixtures.entries()) {
    const symbol = prefix + f.name;
    const company = (
      await pool.query(
        "INSERT INTO companies(symbol,name,isin,sector,industry,current_price,market_cap,shares_outstanding,high_52w,low_52w) VALUES($1,$1,$2,'Audit fixture','Audit fixture',100,$3,10,120,90) RETURNING id",
        [symbol, "ZZ" + id + i, marketCap + i],
      )
    ).rows[0].id as number;
    ids.push(company);
    const statement = (
      type: string,
      basis: string,
      date: string,
      profit: number,
      equity: number,
      sales: number,
      op: number,
      eps: number,
      payout: number | null = 20,
    ) =>
      pool.query(
        "INSERT INTO financial_statements(company_id,statement_type,reporting_type,fiscal_year,period_end,period_name,net_profit,equity_capital,reserves,borrowings,sales,operating_profit,depreciation,eps,dividend_payout_percent) VALUES($1,$2,$3,2024,$4::text::date,$4::text,$5,$6,0,50,$7,$8,10,$9,$10)",
        [company, type, basis, date, profit, equity, sales, op, eps, payout],
      );
    await statement(
      "annual",
      "consolidated",
      "2024-03-31",
      f.annual,
      f.equity,
      200,
      30,
      5,
    );
    for (const date of f.dates)
      await statement("quarterly", "consolidated", date, f.np, 0, 50, 10, 2.5);
    if (f.name === "VALID") {
      await statement(
        "annual",
        "standalone",
        "2024-03-31",
        5,
        100,
        100,
        10,
        1,
        null,
      );
      for (const date of quarters.slice(1))
        await statement("quarterly", "standalone", date, 1, 0, 20, 4, 1);
    }
  }
}

const golden = (actual: any, expected: Record<string, unknown>) =>
  expect(actual).toMatchObject(expected);

async function compareSurfaces(
  prefix: string,
  marketCap: number,
  ids: number[],
  get: (path: string) => Promise<any>,
  screen: (formula: string) => Promise<{ results: any[] }>,
) {
  for (const [i, f] of fixtures.entries()) {
    const symbol = prefix + f.name;
    const expected = {
      roe: f.roe,
      roe_profit_basis: f.basis,
      roe_profit_period_end:
        f.basis === "TTM"
          ? "2024-09-30"
          : f.basis === "ANNUAL"
            ? "2024-03-31"
            : null,
      roe_equity_period_end: f.basis ? "2024-03-31" : null,
      pe_ratio: f.pe,
      ttm_net_profit: f.ttm,
      ttm_eps: f.ttm === null ? null : "10.0",
      opm_percent: f.opm,
    };
    // PostgreSQL numeric scale on quarter EPS sum is two digits.
    const actual = (
      await pool.query(
        "SELECT * FROM mv_company_ttm_ratios WHERE company_id=$1",
        [ids[i]],
      )
    ).rows[0];
    expected.ttm_eps = f.ttm === null ? null : "10.00";
    golden(actual, expected);
    const detail = await get("/companies/" + symbol);
    golden(detail.ttmRatios, expected);
    const directory = await get("/companies?q=" + symbol);
    golden(directory.companies[0], {
      roe: f.roe,
      roe_profit_basis: f.basis,
    });
    const result = await screen("Market Capitalization = " + (marketCap + i));
    expect(result.results).toHaveLength(1);
    golden(result.results[0], expected);
    if (f.name === "VALID") {
      golden(actual, {
        price_to_book: "10.00",
        book_value: "10.00",
        roce: "13.33",
        debt_to_equity: "0.50",
        ttm_sales: "200.00",
      });
      golden(detail.ttmRatios, {
        price_to_book: "10.00",
        book_value: "10.00",
        roce: "13.33",
        debt_to_equity: "0.50",
        ttm_sales: "200.00",
      });
      const standalone = await get(
        "/companies/" + symbol + "?reporting=standalone",
      );
      golden(standalone.ttmRatios, {
        reporting_basis: "standalone",
        roe: "5.00",
        roe_profit_basis: "ANNUAL",
        roe_profit_period_end: "2024-03-31",
        ttm_eps: null,
        pe_ratio: null,
        dividend_yield: null,
      });
      expect(() => golden(actual, { roe: "20.00" })).toThrow();
    }
  }
}

function registerMissingMetricGolden() {
  it("fails closed on NULL inputs in an otherwise complete four-quarter window", async () => {
    disposable();
    const c = await pool.connect();
    try {
      await c.query("BEGIN");
      await c.query("SET LOCAL statement_timeout = '120s'");
      const company = (
        await c.query(
          "SELECT company_id FROM mv_company_ttm_ratios WHERE roe_profit_basis='TTM' AND ttm_eps>0 AND ttm_net_profit IS NOT NULL ORDER BY company_id LIMIT 1",
        )
      ).rows[0]?.company_id;
      expect(company).toBeDefined();
      // Emulate upstream missing inputs on the isolated database. The current
      // bootstrap uses NOT NULL for these fields; rollback restores constraints.
      await c.query(
        "ALTER TABLE financial_statements ALTER COLUMN eps DROP NOT NULL, ALTER COLUMN net_profit DROP NOT NULL",
      );
      await c.query(
        "UPDATE financial_statements SET eps=NULL, net_profit=NULL WHERE id=(SELECT id FROM financial_statements WHERE company_id=$1 AND reporting_type='consolidated' AND statement_type='quarterly' ORDER BY period_end DESC LIMIT 1)",
        [company],
      );
      await c.query("REFRESH MATERIALIZED VIEW mv_company_ttm_ratios");
      expect(
        (
          await c.query(
            "SELECT ttm_eps, pe_ratio, ttm_net_profit, roe, roe_profit_basis, roe_profit_period_end FROM mv_company_ttm_ratios WHERE company_id=$1",
            [company],
          )
        ).rows[0],
      ).toEqual({
        ttm_eps: null,
        pe_ratio: null,
        ttm_net_profit: null,
        roe: null,
        roe_profit_basis: null,
        roe_profit_period_end: null,
      });
    } finally {
      await c.query("ROLLBACK");
      c.release();
    }
  }, 120_000);
}

// A populated view rebuild is intentionally allowed more time than a request
// query. This timeout applies only to the disposable fixture transaction.
async function refreshFixtureView() {
  const c = await pool.connect();
  try {
    await c.query("BEGIN");
    await c.query("SET LOCAL statement_timeout = '120s'");
    await c.query("REFRESH MATERIALIZED VIEW mv_company_ttm_ratios");
    await c.query("COMMIT");
  } catch (error) {
    await c.query("ROLLBACK");
    throw error;
  } finally {
    c.release();
  }
}

function registerServingGolden() {
  it("matches hand-calculated SQL, detail, directory, formula and durable alert results, including zero and missing data", async () => {
    disposable();
    const id = randomUUID().replaceAll("-", "").slice(0, 12).toUpperCase();
    const prefix = "F23" + id;
    const marketCap = 900_000_000 + parseInt(id.slice(0, 6), 16);
    const ids: number[] = [];
    let user: number | undefined;
    let restored: number[] = [];
    let server: Server | undefined;
    const occurrence = "ratio-golden-" + id;
    try {
      await seedFixtures(prefix, id, marketCap, ids);
      await refreshFixtureView();
      const app = createApp();
      await new Promise<void>((resolve) => {
        server = app.listen(0, "127.0.0.1", () => resolve());
      });
      const base = `http://127.0.0.1:${(server!.address() as { port: number }).port}/api/v1`;
      const get = async (path: string) => {
        const res = await fetch(base + path);
        expect(res.status).toBe(200);
        return (await res.json()) as any;
      };
      const screen = async (formula: string) => {
        const res = await fetch(base + "/screener/run", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ formula }),
        });
        expect(res.status).toBe(200);
        return (await res.json()) as { results: any[] };
      };
      await compareSurfaces(prefix, marketCap, ids, get, screen);
      // A wrong annual ROE must not trigger a published TTM screen or alert.
      const filter =
        "Market Capitalization = " + marketCap + " AND Return on equity = ";
      expect((await screen(filter + "40")).results).toHaveLength(1);
      expect((await screen(filter + "20")).results).toHaveLength(0);
      user = (
        await pool.query(
          "INSERT INTO users(email,password_hash) VALUES($1,'unused') RETURNING id",
          [id + "@audit.invalid"],
        )
      ).rows[0].id;
      restored = (
        await pool.query(
          "UPDATE saved_screens SET alerts_enabled=false WHERE alerts_enabled=true RETURNING id",
        )
      ).rows.map((row) => row.id);
      for (const value of [40, 20])
        await pool.query(
          "INSERT INTO saved_screens(user_id,name,formula,alerts_enabled) VALUES($1,$2,$3,true)",
          [user, String(value), filter + value],
        );
      await runScheduledScreenAlerts(occurrence);
      const alerts = (
        await pool.query(
          "SELECT s.name,a.details FROM screen_alerts a JOIN saved_screens s ON a.saved_screen_id=s.id WHERE s.user_id=$1",
          [user],
        )
      ).rows;
      expect(alerts).toHaveLength(1);
      golden(alerts[0], {
        name: "40",
        details: {
          roe: "40.00",
          roeProfitBasis: "TTM",
          roeProfitPeriodEnd: "2024-09-30",
          roeEquityPeriodEnd: "2024-03-31",
        },
      });
      // Mutate one actual source input and refresh: a previously cached detail
      // must not continue reporting the old golden value.
      await pool.query(
        "UPDATE financial_statements SET net_profit=30 WHERE company_id=$1 AND reporting_type='consolidated' AND statement_type='quarterly' AND period_end='2024-09-30'",
        [ids[0]],
      );
      await refreshFixtureView();
      const changed = await get("/companies/" + prefix + "VALID");
      expect(changed.ttmRatios.roe).toBe("60.00");
      expect(() => golden(changed.ttmRatios, { roe: "40.00" })).toThrow();
    } finally {
      if (server)
        await new Promise<void>((resolve) => server!.close(() => resolve()));
      if (user) await pool.query("DELETE FROM users WHERE id=$1", [user]);
      await pool.query("DELETE FROM background_jobs WHERE id=$1", [
        "schedule_alerts_" +
          createHash("sha256").update(occurrence).digest("hex"),
      ]);
      if (restored.length)
        await pool.query(
          "UPDATE saved_screens SET alerts_enabled=true WHERE id=ANY($1)",
          [restored],
        );
      await pool.query("DELETE FROM companies WHERE id=ANY($1)", [ids]);
      for (const f of fixtures) await cache.invalidateCompany(prefix + f.name);
      await refreshFixtureView();
    }
  }, 120_000);
}

describe("F04/F05/F23: reference values against actual published calculations", () => {
  registerMigrationGolden();
  registerMissingMetricGolden();
  registerServingGolden();
});
