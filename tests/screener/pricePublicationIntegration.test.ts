import { describe, expect, it, vi } from "vitest";

vi.mock("../../src/screener/cache/redis.js", () => ({
  cache: { invalidateCompanies: vi.fn(async () => {}) },
}));
vi.mock("../../src/screener/worker/queue.js", () => ({
  jobQueue: { enqueue: vi.fn() },
}));
vi.mock("../../src/screener/worker/scheduledScreenAlerts.js", () => ({
  runScheduledScreenAlerts: vi.fn(),
}));
vi.mock("../../src/screener/ingestion/exchangeFeeds.js", () => ({
  syncBulkAndBlockDeals: vi.fn(async () => ({ inserted: 0 })),
  syncCorporateAnnouncements: vi.fn(async () => ({ inserted: 0 })),
  syncShareholdingPatterns: vi.fn(async () => ({ updated: 0, excluded: 0 })),
  syncFinancialResults: vi.fn(async () => ({ updated: 0, incomplete: false })),
  syncMarketIndicesAndFiiDii: vi.fn(async () => ({
    updated: 0,
    incomplete: false,
  })),
  syncCorporateActions: vi.fn(async () => ({ inserted: 0 })),
}));

import { cache } from "../../src/screener/cache/redis.js";
import { jobQueue } from "../../src/screener/worker/queue.js";
import { pool, refreshMaterializedView } from "../../src/screener/db/pool.js";
import {
  NseBhavcopyAdapter,
  type MarketTick,
} from "../../src/screener/ingestion/marketAdapter.js";
import { runIngestionSync } from "../../src/screener/ingestion/sync.js";

function requireDisposableDatabase() {
  const url = new URL(process.env.DATABASE_URL ?? "http://invalid");
  if (
    !["localhost", "127.0.0.1"].includes(url.hostname) ||
    url.pathname !== "/rhea_screener" ||
    !["5432", "5433"].includes(url.port)
  ) {
    throw new Error(
      "Publisher integration requires a disposable loopback database",
    );
  }
}

describe("exact daily publisher, isolated PostgreSQL", () => {
  it("preserves the existing NSE tuple on BSE fallback, then accepts source-verified correction", async () => {
    requireDisposableDatabase();
    const names = ["AUDITPXTA", "AUDITPXTB"];
    const isins = ["INE000Z01001", "INE000Z01002"];
    const day = "2026-12-24";
    const ids: number[] = [];
    const fetch = vi.spyOn(NseBhavcopyAdapter.prototype, "fetchDailyBatch");
    vi.stubEnv("MARKET_DATA_PROVIDER", "nse");
    const bar = (
      i: number,
      exchangeSource: "NSE_BHAVCOPY" | "BSE_BHAVCOPY",
      open: number,
    ): MarketTick => ({
      symbol: names[i]!,
      isin: isins[i]!,
      exchangeSource,
      tradeDate: day,
      exactOpen: open,
      exactHigh: 115,
      exactLow: 85,
      exactClose: 105,
      volume: 1234,
      priceDeltaPercent: 5,
      deliveryPercent: 50,
    });
    try {
      for (let i = 0; i < names.length; i++) {
        const row = await pool.query<{ id: number }>(
          "INSERT INTO companies(symbol,name,isin,sector,industry,current_price,high_52w,low_52w,market_cap,shares_outstanding,as_of,data_source) VALUES ($1,$1,$2,'Audit fixture','Audit fixture',100,999,1,1000,10,'2026-12-23','SEED_FIXTURE') RETURNING id",
          [names[i], isins[i]],
        );
        ids.push(row.rows[0]!.id);
      }
      await pool.query(
        "INSERT INTO price_history(company_id,date,open,high,low,close,volume,source,as_of) VALUES ($1,'2026-12-24',100,110,90,101,1000,'NSE_BHAVCOPY','2026-12-24')",
        [ids[0]],
      );
      await pool.query(
        "UPDATE companies SET current_price=101,as_of='2026-12-24',data_source='NSE_BHAVCOPY' WHERE id=$1",
        [ids[0]],
      );
      fetch.mockResolvedValueOnce({
        failedFeeds: ["nse_equities"],
        ticks: [bar(0, "BSE_BHAVCOPY", 102), bar(1, "BSE_BHAVCOPY", 102)],
      });
      const first = await runIngestionSync(undefined, {
        now: new Date("2026-12-24T13:05:00Z"),
      });
      expect(first.updatedCount).toBe(1);
      expect(first.coverageIncomplete).toBe(true);
      const rows = async () =>
        (
          await pool.query(
            "SELECT company_id,open::text,close::text,source,as_of::text,delivery_volume,delivery_percentage::text FROM price_history WHERE company_id=ANY($1::int[]) AND date=$2 ORDER BY company_id",
            [ids, day],
          )
        ).rows;
      expect(await rows()).toMatchObject([
        { company_id: ids[0], open: "100.00", source: "NSE_BHAVCOPY" },
        {
          company_id: ids[1],
          open: "102.00",
          source: "BSE_BHAVCOPY",
          as_of: day,
          delivery_volume: null,
          delivery_percentage: "50.00",
        },
      ]);
      const masters = async () =>
        (
          await pool.query(
            "SELECT id,current_price::text,high_52w::text,low_52w::text,data_source,as_of::text FROM companies WHERE id=ANY($1::int[]) ORDER BY id",
            [ids],
          )
        ).rows;
      expect(await masters()).toMatchObject([
        { id: ids[0], current_price: "101.00", data_source: "NSE_BHAVCOPY" },
        {
          id: ids[1],
          current_price: "105.00",
          high_52w: "115.00",
          low_52w: "85.00",
          data_source: "BSE_BHAVCOPY",
          as_of: day,
        },
      ]);
      fetch.mockResolvedValueOnce({
        failedFeeds: [],
        ticks: [bar(0, "NSE_BHAVCOPY", 103), bar(1, "NSE_BHAVCOPY", 104)],
      });
      const next = await runIngestionSync(undefined, {
        now: new Date("2026-12-24T13:05:00Z"),
      });
      expect(next.updatedCount).toBe(2);
      expect(await rows()).toMatchObject([
        {
          company_id: ids[0],
          open: "103.00",
          source: "NSE_BHAVCOPY",
          as_of: day,
        },
        {
          company_id: ids[1],
          open: "104.00",
          source: "NSE_BHAVCOPY",
          as_of: day,
        },
      ]);
      expect(await masters()).toMatchObject([
        {
          id: ids[0],
          current_price: "105.00",
          high_52w: "115.00",
          low_52w: "85.00",
          data_source: "NSE_BHAVCOPY",
        },
        {
          id: ids[1],
          current_price: "105.00",
          high_52w: "115.00",
          low_52w: "85.00",
          data_source: "NSE_BHAVCOPY",
        },
      ]);
    } finally {
      fetch.mockRestore();
      vi.unstubAllEnvs();
      if (ids.length)
        await pool.query("DELETE FROM companies WHERE id=ANY($1::int[])", [
          ids,
        ]);
      await refreshMaterializedView();
    }
  });
});

describe("locked issuer identity, isolated PostgreSQL", () => {
  it("rejects identity drift between the exchange fetch and locked publication", async () => {
    requireDisposableDatabase();
    const symbol = "AUDITPXTDRIFT";
    const isin = "INE000Z01003";
    const day = "2026-12-24";
    const fixture = await pool.query<{ id: number }>(
      "INSERT INTO companies(symbol,name,isin,sector,industry,current_price,high_52w,low_52w,market_cap,shares_outstanding,as_of,data_source) VALUES ($1,$1,$2,'Audit fixture','Audit fixture',100,110,90,1000,10,'2026-12-23','SEED_FIXTURE') RETURNING id",
      [symbol, isin],
    );
    const id = fixture.rows[0]!.id;
    vi.stubEnv("MARKET_DATA_PROVIDER", "nse");
    const fetch = vi.spyOn(NseBhavcopyAdapter.prototype, "fetchDailyBatch");
    try {
      fetch.mockImplementationOnce(async () => {
        await pool.query("UPDATE companies SET isin=$1 WHERE id=$2", [
          "INE000Z01004",
          id,
        ]);
        return {
          failedFeeds: [],
          ticks: [
            {
              symbol,
              isin,
              tradeDate: day,
              exchangeSource: "NSE_BHAVCOPY",
              exactOpen: 100,
              exactHigh: 110,
              exactLow: 90,
              exactClose: 105,
              volume: 1000,
              priceDeltaPercent: 5,
              deliveryPercent: 0,
            },
          ],
        };
      });
      await expect(
        runIngestionSync(undefined, { now: new Date("2026-12-24T13:05:00Z") }),
      ).rejects.toThrow("Issuer identity changed before price publication");
      const check = await pool.query(
        "SELECT current_price::text,as_of::text,(SELECT count(*)::int FROM price_history WHERE company_id=$1) AS prices FROM companies WHERE id=$1",
        [id],
      );
      expect(check.rows[0]).toEqual({
        current_price: "100.00",
        as_of: "2026-12-23",
        prices: 0,
      });
    } finally {
      fetch.mockRestore();
      vi.unstubAllEnvs();
      await pool.query("DELETE FROM companies WHERE id=$1", [id]);
    }
  });
});

async function atomicSnapshot(ids: number[], day: string) {
  return {
    master: (
      await pool.query(
        "SELECT id,current_price::text,market_cap::text,as_of::text,high_52w::text,low_52w::text FROM companies WHERE id=ANY($1::int[]) ORDER BY id",
        [ids],
      )
    ).rows,
    candles: (
      await pool.query(
        "SELECT company_id,open::text,close::text,source FROM price_history WHERE company_id=ANY($1::int[]) AND date=$2 ORDER BY company_id",
        [ids, day],
      )
    ).rows,
    ratios: (
      await pool.query(
        "SELECT company_id,current_price::text,market_cap::text FROM mv_company_ttm_ratios WHERE company_id=ANY($1::int[]) ORDER BY company_id",
        [ids],
      )
    ).rows,
    freshness: (
      await pool.query(
        "SELECT * FROM dataset_freshness WHERE dataset_key='prices'",
      )
    ).rows,
    ledger: (
      await pool.query(
        "SELECT count(*)::int AS count FROM ingestion_runs WHERE stage='PUBLISH'",
      )
    ).rows[0]!.count,
  };
}

describe("run-wide atomic publication, isolated PostgreSQL", () => {
  it("rolls back an earlier successful batch and derived view when a later candle or receipt fails, then replays", async () => {
    requireDisposableDatabase();
    const symbols = ["AUDITATOMICONE", "AUDITATOMICTWO"];
    const isins = ["INE000Z01005", "INE000Z01006"];
    const ids: number[] = [];
    const day = "2026-12-24";
    const fetch = vi.spyOn(NseBhavcopyAdapter.prototype, "fetchDailyBatch");
    vi.stubEnv("MARKET_DATA_PROVIDER", "nse");
    const bars: MarketTick[] = symbols.map((symbol, i) => ({
      symbol,
      isin: isins[i]!,
      exchangeSource: "NSE_BHAVCOPY",
      tradeDate: day,
      exactOpen: 103,
      exactHigh: 115,
      exactLow: 97,
      exactClose: 105,
      volume: 1200,
      priceDeltaPercent: 5,
      deliveryPercent: 50,
    }));
    const snapshot = () => atomicSnapshot(ids, day);
    let receiptId: string | undefined;
    try {
      for (let i = 0; i < symbols.length; i++) {
        const result = await pool.query<{ id: number }>(
          "INSERT INTO companies(symbol,name,isin,sector,industry,current_price,high_52w,low_52w,market_cap,shares_outstanding,as_of,data_source) VALUES ($1,$1,$2,'Audit fixture','Audit fixture',100,110,90,1000,10,'2026-12-23','SEED_FIXTURE') RETURNING id",
          [symbols[i], isins[i]],
        );
        ids.push(result.rows[0]!.id);
      }
      await refreshMaterializedView();
      const baseline = await snapshot();
      expect(baseline.ratios).toHaveLength(2);
      expect(baseline.candles).toHaveLength(0);
      vi.mocked(cache.invalidateCompanies).mockClear();
      vi.mocked(jobQueue.enqueue).mockClear();
      const publish = () => {
        fetch.mockResolvedValueOnce({ failedFeeds: [], ticks: bars });
        return runIngestionSync(undefined, {
          now: new Date("2026-12-24T13:05:00Z"),
          batchSize: 1,
        });
      };
      // The second issuer is in a separate SQL batch. Its trigger fails only
      // after the first valid candle and master have been written.
      await pool.query(`CREATE FUNCTION audit_atomic_candle_failure() RETURNS trigger
        LANGUAGE plpgsql AS $$ BEGIN
          IF NEW.company_id = ${ids[1]!} THEN RAISE EXCEPTION 'audit second batch failure'; END IF;
          RETURN NEW;
        END $$;
        CREATE TRIGGER audit_atomic_candle_failure BEFORE INSERT OR UPDATE ON price_history
        FOR EACH ROW EXECUTE FUNCTION audit_atomic_candle_failure();`);
      await expect(publish()).rejects.toThrow("audit second batch failure");
      expect(await snapshot()).toEqual(baseline);
      expect(cache.invalidateCompanies).not.toHaveBeenCalled();
      expect(jobQueue.enqueue).not.toHaveBeenCalled();
      await pool.query(
        "DROP TRIGGER audit_atomic_candle_failure ON price_history",
      );

      // Fail at the final receipt, after all price writes and the ratio
      // refresh. An independent connection must still see the old version.
      await pool.query(`CREATE FUNCTION audit_atomic_receipt_failure() RETURNS trigger
        LANGUAGE plpgsql AS $$ BEGIN
          IF NEW.stage = 'PUBLISH' AND NEW.metadata->>'scope' = 'equity_prices'
          THEN RAISE EXCEPTION 'audit receipt failure'; END IF;
          RETURN NEW;
        END $$;
        CREATE TRIGGER audit_atomic_receipt_failure BEFORE INSERT ON ingestion_runs
        FOR EACH ROW EXECUTE FUNCTION audit_atomic_receipt_failure();`);
      await expect(publish()).rejects.toThrow("audit receipt failure");
      expect(await snapshot()).toEqual(baseline);
      expect(cache.invalidateCompanies).not.toHaveBeenCalled();
      expect(jobQueue.enqueue).not.toHaveBeenCalled();
      await pool.query(
        "DROP TRIGGER audit_atomic_receipt_failure ON ingestion_runs",
      );

      const retry = await publish();
      expect(retry.updatedCount).toBe(2);
      expect(retry.coverageIncomplete).toBe(true);
      const committed = await snapshot();
      expect(committed.master).toMatchObject(
        ids.map((id) => ({
          id,
          current_price: "105.00",
          market_cap: "1050.00",
          as_of: day,
        })),
      );
      expect(committed.candles).toMatchObject(
        ids.map((id) => ({
          company_id: id,
          open: "103.00",
          close: "105.00",
          source: "NSE_BHAVCOPY",
        })),
      );
      expect(committed.ratios).toMatchObject(
        ids.map((id) => ({
          company_id: id,
          current_price: "105.00",
          market_cap: "1050.00",
        })),
      );
      expect(committed.freshness).toEqual(baseline.freshness);
      expect(committed.ledger).toBe(baseline.ledger + 1);
      const receipt = await pool.query(
        "SELECT status,row_count,metadata FROM ingestion_runs WHERE stage='PUBLISH' ORDER BY id DESC LIMIT 1",
      );
      receiptId = receipt.rows[0]?.metadata?.publicationId;
      expect(receipt.rows[0]).toMatchObject({
        status: "PARTIAL",
        row_count: 2,
        metadata: {
          publicationId: expect.any(String),
          scope: "equity_prices",
          observedTradeDates: [day],
        },
      });
      expect(cache.invalidateCompanies).toHaveBeenCalledExactlyOnceWith(
        symbols,
        { required: true },
      );
      expect(jobQueue.enqueue).toHaveBeenCalledTimes(1);
    } finally {
      fetch.mockRestore();
      vi.unstubAllEnvs();
      await pool.query(
        "DROP TRIGGER IF EXISTS audit_atomic_candle_failure ON price_history; DROP FUNCTION IF EXISTS audit_atomic_candle_failure(); DROP TRIGGER IF EXISTS audit_atomic_receipt_failure ON ingestion_runs; DROP FUNCTION IF EXISTS audit_atomic_receipt_failure()",
      );
      if (receiptId)
        await pool.query(
          "DELETE FROM ingestion_runs WHERE metadata->>'publicationId'=$1",
          [receiptId],
        );
      if (ids.length)
        await pool.query("DELETE FROM companies WHERE id=ANY($1::int[])", [
          ids,
        ]);
      await refreshMaterializedView();
    }
  });
});
