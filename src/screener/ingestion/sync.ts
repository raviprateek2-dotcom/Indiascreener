import { fileURLToPath } from "url";
import { pool, refreshMaterializedView } from "../db/pool.js";
import { getPricePool } from "../db/pricePool.js";
import { cache } from "../cache/redis.js";
import { jobQueue } from "../worker/queue.js";
import { runScheduledScreenAlerts } from "../worker/scheduledScreenAlerts.js";
import {
  getActiveMarketDataAdapter,
  hasExactCandle,
  type MarketTick,
} from "./marketAdapter.js";
import { indiaMarketClock, marketSessionStatus } from "./marketCalendar.js";
import {
  syncBulkAndBlockDeals,
  syncCorporateActions,
  syncCorporateAnnouncements,
  syncFinancialResults,
  syncMarketIndicesAndFiiDii,
  syncShareholdingPatterns,
} from "./exchangeFeeds.js";

export type { MarketTick };

const DEFAULT_BATCH_SIZE = 500;

interface CompanySyncRow {
  id: number;
  symbol: string;
  current_price: string;
  high_52w: string;
  low_52w: string;
}

export async function runIngestionSync(
  ticks?: MarketTick[],
  options: {
    batchSize?: number;
    now?: Date;
    scheduledExecutionId?: string;
  } = {},
): Promise<{
  updatedCount: number;
  excludedCount: number;
  adapter: string;
  failedFeeds?: string[];
  coverageIncomplete?: boolean;
  skippedReason?: "NON_TRADING_DAY" | "NO_VALID_TICKS";
}> {
  const adapter = getActiveMarketDataAdapter();
  if (
    !ticks &&
    adapter.name === "LOCAL_DETERMINISTIC_FIXTURE" &&
    (process.env.VERCEL === "1" || process.env.NODE_ENV === "production")
  ) {
    console.log(
      "[Ingestion Sync]: Skipping synthetic LOCAL_DETERMINISTIC_FIXTURE in production to preserve real NSE_BHAVCOPY prices.",
    );
    return {
      updatedCount: 0,
      excludedCount: 0,
      adapter: adapter.name,
      skippedReason: "NO_VALID_TICKS",
    };
  }
  const clock = indiaMarketClock(options.now);
  if (!ticks) {
    const session = marketSessionStatus(clock.date);
    if (session === "UNKNOWN")
      throw new Error(
        `Exchange calendar unavailable for ${clock.date}; market sync blocked.`,
      );
    if (session === "NON_TRADING") {
      console.log(
        `[Ingestion Sync]: Skipping sync on non-trading day ${clock.date} (${clock.weekday ?? "holiday"}).`,
      );
      return {
        updatedCount: 0,
        excludedCount: 0,
        adapter: adapter.name,
        skippedReason: "NON_TRADING_DAY",
      };
    }
  }
  const batchSize = Math.max(1, options.batchSize ?? DEFAULT_BATCH_SIZE);
  console.log(
    `[Ingestion Sync]: Initiating batched sync via adapter '${adapter.name}'...`,
  );

  const companiesRes = await pool.query<CompanySyncRow>(
    `SELECT id, symbol, current_price, high_52w, low_52w FROM companies ORDER BY id ASC`,
  );
  const allCompanies = companiesRes.rows;
  const resolvedTicks =
    ticks ?? (await adapter.fetchDailyTicks(allCompanies.map((r) => r.symbol)));
  const fixture = !ticks && adapter.name === "LOCAL_DETERMINISTIC_FIXTURE";
  const tickMap = new Map<string, MarketTick>();
  const duplicates = new Set<string>();
  for (const tick of resolvedTicks) {
    const symbol = tick.symbol.toUpperCase();
    if (tickMap.has(symbol)) duplicates.add(symbol);
    tickMap.set(symbol, tick);
  }
  for (const symbol of duplicates) tickMap.delete(symbol);
  let updatedCount = 0;
  let excludedCount = 0;
  let latestTradeDate: string | null = null;
  const observedTradeDates = new Set<string>();

  for (let i = 0; i < allCompanies.length; i += batchSize) {
    const batch = allCompanies.slice(i, i + batchSize);

    const ids: number[] = [];
    const symbolsToInvalidate: string[] = [];
    const newPrices: number[] = [];
    const newHighs: number[] = [];
    const newLows: number[] = [];
    const tradeDates: string[] = [];
    const openPrices: number[] = [];
    const candleHighs: number[] = [];
    const candleLows: number[] = [];
    const volumes: number[] = [];
    const delVolumes: Array<number | null> = [];
    const delPercents: Array<number | null> = [];

    for (const c of batch) {
      const tick = tickMap.get(c.symbol.toUpperCase());
      if (!tick) {
        // Never fabricate flat prices, synthetic volume, or delivery percentages for missing ticks (E66 / F01)
        excludedCount++;
        continue;
      }

      const tradeDate = tick.tradeDate?.trim();
      if (!tradeDate || !/^\d{4}-\d{2}-\d{2}$/.test(tradeDate)) {
        excludedCount++;
        continue;
      }
      if (
        tradeDate > clock.date ||
        marketSessionStatus(tradeDate) !== "TRADING" ||
        (!fixture && !hasExactCandle(tick))
      ) {
        excludedCount++;
        continue;
      }

      const curPrice = parseFloat(c.current_price);
      const rawClose =
        tick.exactClose !== undefined
          ? tick.exactClose
          : Number.isFinite(curPrice) &&
              curPrice > 0 &&
              Number.isFinite(tick.priceDeltaPercent)
            ? curPrice * (1 + tick.priceDeltaPercent / 100)
            : NaN;
      const newPrice = Math.round(rawClose * 100) / 100;
      if (!Number.isFinite(newPrice) || newPrice <= 0) {
        excludedCount++;
        continue;
      }

      const rawOpen =
        tick.exactOpen !== undefined &&
        Number.isFinite(tick.exactOpen) &&
        tick.exactOpen > 0
          ? tick.exactOpen
          : newPrice;
      const openPrice = Math.round(rawOpen * 100) / 100;
      const rawHigh =
        tick.exactHigh !== undefined &&
        Number.isFinite(tick.exactHigh) &&
        tick.exactHigh > 0
          ? tick.exactHigh
          : newPrice;
      const rawLow =
        tick.exactLow !== undefined &&
        Number.isFinite(tick.exactLow) &&
        tick.exactLow > 0
          ? tick.exactLow
          : newPrice;
      const candleHigh =
        Math.round(Math.max(openPrice, newPrice, rawHigh) * 100) / 100;
      const candleLow =
        Math.round(Math.min(openPrice, newPrice, rawLow) * 100) / 100;

      const volume =
        Number.isFinite(tick.volume) && tick.volume >= 0
          ? Math.round(tick.volume)
          : 0;
      const hasDelivery =
        Number.isFinite(tick.deliveryPercent) &&
        tick.deliveryPercent > 0 &&
        tick.deliveryPercent <= 100;
      const delPercent = hasDelivery
        ? Math.round(tick.deliveryPercent * 100) / 100
        : null;
      const delVol = hasDelivery
        ? Math.round(volume * (tick.deliveryPercent / 100))
        : null;

      const prevHigh52 = parseFloat(c.high_52w);
      const prevLow52 = parseFloat(c.low_52w);
      const newHigh =
        Number.isFinite(prevHigh52) && prevHigh52 > 0
          ? Math.max(prevHigh52, candleHigh)
          : candleHigh;
      const newLow =
        Number.isFinite(prevLow52) && prevLow52 > 0
          ? Math.min(prevLow52, candleLow)
          : candleLow;

      observedTradeDates.add(tradeDate);
      if (!latestTradeDate || tradeDate > latestTradeDate) {
        latestTradeDate = tradeDate;
      }

      ids.push(c.id);
      symbolsToInvalidate.push(c.symbol);
      openPrices.push(openPrice);
      candleHighs.push(candleHigh);
      candleLows.push(candleLow);
      newPrices.push(newPrice);
      newHighs.push(newHigh);
      newLows.push(newLow);
      tradeDates.push(tradeDate);
      volumes.push(volume);
      delVolumes.push(delVol);
      delPercents.push(delPercent);
    }

    if (ids.length === 0) {
      continue;
    }

    const byPool = new Map<typeof pool, number[]>();
    for (let k = 0; k < ids.length; k++) {
      const targetPool = getPricePool(ids[k]!);
      const list = byPool.get(targetPool) || [];
      list.push(k);
      byPool.set(targetPool, list);
    }

    // Atomic transaction for master + primary price_history pool (F10)
    const masterClient = await pool.connect();
    try {
      await masterClient.query("BEGIN");
      await masterClient.query(
        `UPDATE companies AS c
         SET current_price = u.current_price,
             high_52w = u.high_52w,
             low_52w = u.low_52w,
             market_cap = CASE
               WHEN c.shares_outstanding > 0 THEN ROUND(c.shares_outstanding * u.current_price, 2)
               ELSE c.market_cap
             END,
             data_source = $6,
             as_of = u.as_of::date,
             updated_at = CURRENT_TIMESTAMP
         FROM UNNEST($1::int[], $2::numeric[], $3::numeric[], $4::numeric[], $5::date[])
           AS u(id, current_price, high_52w, low_52w, as_of)
         WHERE c.id = u.id AND (c.as_of IS NULL OR c.as_of <= u.as_of)`,
        [ids, newPrices, newHighs, newLows, tradeDates, adapter.name],
      );

      const primaryIndices = byPool.get(pool);
      if (primaryIndices && primaryIndices.length > 0) {
        await masterClient.query(
          `INSERT INTO price_history (company_id, date, open, high, low, close, volume, delivery_volume, delivery_percentage, source)
           SELECT *, $10::varchar FROM UNNEST($1::int[], $2::date[], $3::numeric[], $4::numeric[], $5::numeric[], $6::numeric[], $7::bigint[], $8::bigint[], $9::numeric[])
           ON CONFLICT (company_id, date) DO UPDATE SET
             open = EXCLUDED.open,
             close = EXCLUDED.close,
             high = EXCLUDED.high,
             low = EXCLUDED.low,
             volume = EXCLUDED.volume,
             delivery_volume = EXCLUDED.delivery_volume,
             delivery_percentage = EXCLUDED.delivery_percentage,
             source = EXCLUDED.source`,
          [
            primaryIndices.map((k) => ids[k]!),
            primaryIndices.map((k) => tradeDates[k]!),
            primaryIndices.map((k) => openPrices[k]!),
            primaryIndices.map((k) => candleHighs[k]!),
            primaryIndices.map((k) => candleLows[k]!),
            primaryIndices.map((k) => newPrices[k]!),
            primaryIndices.map((k) => volumes[k]!),
            primaryIndices.map((k) => delVolumes[k]!),
            primaryIndices.map((k) => delPercents[k]!),
            adapter.name,
          ],
        );
        // Recompute rolling 52W high/low from trailing 365 days so expired peaks/troughs roll off (F19)
        const primaryIds = primaryIndices.map((k) => ids[k]!);
        await masterClient.query(
          `UPDATE companies AS c
           SET high_52w = COALESCE(s.h52, c.high_52w),
               low_52w = COALESCE(s.l52, c.low_52w)
           FROM (
             SELECT p.company_id, MAX(p.high) AS h52, MIN(p.low) AS l52
             FROM price_history p JOIN companies current_master ON current_master.id = p.company_id
             WHERE p.company_id = ANY($1::int[])
               AND p.date BETWEEN current_master.as_of - INTERVAL '365 days' AND current_master.as_of
             GROUP BY p.company_id
           ) AS s
           WHERE c.id = s.company_id`,
          [primaryIds],
        );
      }
      await masterClient.query("COMMIT");
    } catch (err) {
      await masterClient.query("ROLLBACK").catch(() => {});
      throw err;
    } finally {
      masterClient.release();
    }

    for (const [targetPool, indices] of byPool.entries()) {
      if (targetPool === pool) continue;
      await targetPool.query(
        `INSERT INTO price_history (company_id, date, open, high, low, close, volume, delivery_volume, delivery_percentage, source)
         SELECT *, $10::varchar FROM UNNEST($1::int[], $2::date[], $3::numeric[], $4::numeric[], $5::numeric[], $6::numeric[], $7::bigint[], $8::bigint[], $9::numeric[])
         ON CONFLICT (company_id, date) DO UPDATE SET
           open = EXCLUDED.open,
           close = EXCLUDED.close,
           high = EXCLUDED.high,
           low = EXCLUDED.low,
           volume = EXCLUDED.volume,
           delivery_volume = EXCLUDED.delivery_volume,
           delivery_percentage = EXCLUDED.delivery_percentage,
           source = EXCLUDED.source`,
        [
          indices.map((k) => ids[k]!),
          indices.map((k) => tradeDates[k]!),
          indices.map((k) => openPrices[k]!),
          indices.map((k) => candleHighs[k]!),
          indices.map((k) => candleLows[k]!),
          indices.map((k) => newPrices[k]!),
          indices.map((k) => volumes[k]!),
          indices.map((k) => delVolumes[k]!),
          indices.map((k) => delPercents[k]!),
          adapter.name,
        ],
      );
    }

    await cache.invalidateCompanies(symbolsToInvalidate);
    updatedCount += ids.length;
  }

  if (updatedCount === 0 || !latestTradeDate) {
    console.warn(
      `[Ingestion Sync]: Zero valid trading-day ticks written (excluded=${excludedCount}); skipping MV refresh and FRESH stamp.`,
    );
    return {
      updatedCount: 0,
      excludedCount,
      adapter: adapter.name,
      skippedReason: "NO_VALID_TICKS",
    };
  }

  console.log(
    "[Ingestion Sync]: Refreshing mv_company_ttm_ratios materialized view...",
  );
  await refreshMaterializedView();

  const failedFeeds: string[] = [];
  if (options.scheduledExecutionId) {
    try {
      await runScheduledScreenAlerts(options.scheduledExecutionId);
    } catch {
      failedFeeds.push("screen_alert_worker");
    }
  } else {
    console.log("[Ingestion Sync]: Enqueuing screen alert evaluations...");
    jobQueue.enqueue("EVALUATE_SCREEN_ALERTS", {});
  }

  if (!ticks && adapter.name === "NSE_BHAVCOPY") {
    const feedNames = [
      "bulk_deals",
      "announcements",
      "shareholding",
      "financials",
      "indices",
      "corp_actions",
    ] as const;
    const settled = await Promise.allSettled([
      syncBulkAndBlockDeals(),
      syncCorporateAnnouncements(),
      syncShareholdingPatterns(),
      syncFinancialResults(25, 1),
      syncMarketIndicesAndFiiDii(),
      syncCorporateActions(),
    ]);
    const [dealsRes, annsRes, shpRes, finRes, idxRes, caRes] = settled;
    settled.forEach((r, idx) => {
      if (r.status === "rejected") failedFeeds.push(feedNames[idx]!);
    });
    if (shpRes.status === "fulfilled" && shpRes.value.excluded > 0)
      failedFeeds.push("shareholding:partial");
    if (finRes.status === "fulfilled" && finRes.value.incomplete)
      failedFeeds.push("financials:partial");
    if (idxRes.status === "fulfilled" && idxRes.value.incomplete)
      failedFeeds.push("indices:partial");
    console.log(
      `[Ingestion Sync]: Live feeds synced (bulk_deals=${dealsRes.status === "fulfilled" ? dealsRes.value.inserted : "err"}, announcements=${annsRes.status === "fulfilled" ? annsRes.value.inserted : "err"}, shareholding=${shpRes.status === "fulfilled" ? shpRes.value.updated : "err"}, financials=${finRes.status === "fulfilled" ? finRes.value.updated : "err"}, indices=${idxRes.status === "fulfilled" ? idxRes.value.updated : "err"}, corp_actions=${caRes.status === "fulfilled" ? caRes.value.inserted : "err"}).`,
    );
    if (finRes.status === "fulfilled" && finRes.value.updated > 0) {
      await refreshMaterializedView();
    }
  }

  const coverageIncomplete =
    excludedCount > 0 ||
    observedTradeDates.size !== 1 ||
    latestTradeDate !== clock.date;
  const incomplete = coverageIncomplete || failedFeeds.length > 0;
  // Preserve the prior whole-dataset freshness date when a run lacks coverage.
  // Record the exact observed date range and exclusions, and do not swallow provenance failures.
  const provenance = await pool.connect();
  try {
    await provenance.query("BEGIN");
    const details = JSON.stringify({
      observedTradeDates: [...observedTradeDates].sort(),
      excludedCount,
      failedFeeds,
    });
    if (!incomplete) {
      await provenance.query(
        `INSERT INTO dataset_freshness (dataset_key, source, as_of, last_updated, status, row_count, details)
         VALUES ('prices', $1, $2::date, CURRENT_TIMESTAMP, 'FRESH', $3, $4::jsonb)
         ON CONFLICT (dataset_key) DO UPDATE SET
           source = EXCLUDED.source, as_of = EXCLUDED.as_of, last_updated = CURRENT_TIMESTAMP,
           status = EXCLUDED.status, row_count = EXCLUDED.row_count, details = EXCLUDED.details
         WHERE dataset_freshness.as_of <= EXCLUDED.as_of`,
        [adapter.name, latestTradeDate, updatedCount, details],
      );
    }
    await provenance.query(
      `INSERT INTO ingestion_runs (run_date, stage, status, source, row_count, message, metadata)
       VALUES ($1::date, 'PUBLISH', $2, $3, $4, $5, $6::jsonb)`,
      [
        clock.date,
        incomplete ? "PARTIAL" : "SUCCESS",
        adapter.name,
        updatedCount,
        `Batched market sync completed (excluded=${excludedCount})`,
        details,
      ],
    );
    await provenance.query("COMMIT");
  } catch (err) {
    await provenance.query("ROLLBACK").catch(() => {});
    throw err;
  } finally {
    provenance.release();
  }
  console.log(
    `[Ingestion Sync]: ${incomplete ? "Partially synchronized" : "Successfully synchronized"} ${updatedCount} companies (excluded=${excludedCount}, failedFeeds=${failedFeeds.length}).`,
  );
  return {
    updatedCount,
    excludedCount,
    adapter: adapter.name,
    coverageIncomplete,
    ...(failedFeeds.length > 0 ? { failedFeeds } : {}),
  };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  runIngestionSync()
    .then((result) =>
      process.exit(
        result.coverageIncomplete ||
          result.failedFeeds?.length ||
          result.skippedReason === "NO_VALID_TICKS"
          ? 1
          : 0,
      ),
    )
    .catch((err) => {
      console.error("[Ingestion Sync Error]:", err);
      process.exit(1);
    });
}
