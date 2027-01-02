import { fileURLToPath } from "url";
import { randomUUID } from "node:crypto";
import {
  queryMaintenance,
  refreshMaterializedView,
  refreshMaterializedViewInTransaction,
  withMaintenanceTransaction,
} from "../db/pool.js";
import { getPriceShardCount } from "../db/pricePool.js";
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
  isin: string;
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
    (ticks || adapter.name === "LOCAL_DETERMINISTIC_FIXTURE") &&
    (process.env.VERCEL === "1" || process.env.NODE_ENV === "production")
  ) {
    console.log(
      "[Ingestion Sync]: Explicit or synthetic test ticks are blocked in production.",
    );
    return {
      updatedCount: 0,
      excludedCount: 0,
      adapter: adapter.name,
      skippedReason: "NO_VALID_TICKS",
    };
  }
  const clock = indiaMarketClock(options.now);
  if (
    options.scheduledExecutionId &&
    !ticks &&
    clock.date !== indiaMarketClock().date
  ) {
    throw new Error(
      "Late market occurrence requires an explicit historical replay",
    );
  }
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
  // Until there is a reconciled cross-store commit protocol, never advance a
  // master whose price history would be written to an independent shard.
  if (getPriceShardCount() > 0) {
    throw new Error(
      "Price shard publication requires an atomic reconciliation protocol; no writes performed",
    );
  }
  const batchSize = options.batchSize ?? DEFAULT_BATCH_SIZE;
  if (
    !Number.isSafeInteger(batchSize) ||
    batchSize < 1 ||
    batchSize > DEFAULT_BATCH_SIZE
  ) {
    throw new Error("Invalid price publication batch size");
  }
  console.log(
    `[Ingestion Sync]: Initiating batched sync via adapter '${adapter.name}'...`,
  );

  const companiesRes = await queryMaintenance<CompanySyncRow>(
    `SELECT id, symbol, isin, current_price FROM companies ORDER BY id ASC`,
  );
  const allCompanies = companiesRes.rows;
  const symbols = allCompanies.map((r) => r.symbol);
  const context = {
    sessionDate: clock.date,
    identities: new Map(
      allCompanies.map((r) => [r.symbol.toUpperCase(), r.isin]),
    ),
  };
  const fetched =
    !ticks && adapter.fetchDailyBatch
      ? await adapter.fetchDailyBatch(symbols, context)
      : {
          ticks: ticks ?? (await adapter.fetchDailyTicks(symbols, context)),
          failedFeeds: [],
        };
  const resolvedTicks = fetched.ticks;
  const failedFeeds = [...fetched.failedFeeds];
  const fixture = !ticks && adapter.name === "LOCAL_DETERMINISTIC_FIXTURE";
  const tickMap = new Map<string, MarketTick>();
  const duplicates = new Set<string>();
  for (const tick of resolvedTicks) {
    const symbol = tick.symbol.toUpperCase();
    if (tickMap.has(symbol)) duplicates.add(symbol);
    tickMap.set(symbol, tick);
  }
  for (const symbol of duplicates) tickMap.delete(symbol);
  const publicationId = randomUUID();
  const committedSymbols = new Set<string>();
  let coverageIncomplete = true;
  let updatedCount = 0;
  let excludedCount = 0;
  let newerMasterCount = 0;
  let latestTradeDate: string | null = null;
  const observedTradeDates = new Set<string>();
  const observedSources = new Set<string>();

  // Bound each SQL statement, but not the transaction: no reader sees a
  // partially committed run, stale ratio view or missing PUBLISH receipt.
  await withMaintenanceTransaction(async (masterClient) => {
    for (let i = 0; i < allCompanies.length; i += batchSize) {
      const batch = allCompanies.slice(i, i + batchSize);

      const ids: number[] = [];
      const symbolsToInvalidate: string[] = [];
      const identityIsins: Array<string | null> = [];
      const newPrices: number[] = [];
      const sources: string[] = [];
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
          (!fixture && !hasExactCandle(tick)) ||
          (!ticks &&
            adapter.name === "NSE_BHAVCOPY" &&
            (tradeDate !== clock.date ||
              !tick.exchangeSource ||
              tick.isin !== c.isin))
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
          tick.deliveryPercent >= 0 &&
          (tick.deliveryPercent > 0 ||
            tick.deliveryPercentObserved === true ||
            (!ticks && adapter.name === "EXTERNAL_HTTP_MARKET_FEED")) &&
          tick.deliveryPercent <= 100;
        const delPercent = hasDelivery
          ? Math.round(tick.deliveryPercent * 100) / 100
          : null;
        // Do not derive delivered shares from an already rounded percentage.
        const delVol =
          Number.isSafeInteger(tick.deliveryVolume) &&
          tick.deliveryVolume! >= 0 &&
          tick.deliveryVolume! <= volume
            ? tick.deliveryVolume!
            : null;

        const source = ticks
          ? "EXPLICIT_TEST_TICKS"
          : (tick.exchangeSource ?? adapter.name);
        ids.push(c.id);
        symbolsToInvalidate.push(c.symbol);
        identityIsins.push(c.isin ?? null);
        openPrices.push(openPrice);
        candleHighs.push(candleHigh);
        candleLows.push(candleLow);
        newPrices.push(newPrice);
        sources.push(source);
        tradeDates.push(tradeDate);
        volumes.push(volume);
        delVolumes.push(delVol);
        delPercents.push(delPercent);
      }

      if (ids.length === 0) {
        continue;
      }

      // The exact row source and date accompany the candle; historical replay
      // cannot regress the master.
      const locked = await masterClient.query(
        `SELECT c.id FROM companies c
         JOIN UNNEST($1::int[], $2::text[], $3::text[]) AS expected(id, symbol, isin)
           ON c.id=expected.id AND c.symbol=expected.symbol
            AND c.isin IS NOT DISTINCT FROM expected.isin
         ORDER BY c.id FOR UPDATE OF c`,
        [ids, symbolsToInvalidate, identityIsins],
      );
      if (locked.rowCount !== ids.length) {
        throw new Error("Issuer identity changed before price publication");
      }
      const publication = await masterClient.query<{ company_id: number }>(
        `INSERT INTO price_history (company_id, date, open, high, low, close, volume, delivery_volume, delivery_percentage, source, as_of)
         SELECT u.*, u.date FROM UNNEST($1::int[], $2::date[], $3::numeric[], $4::numeric[], $5::numeric[], $6::numeric[], $7::bigint[], $8::bigint[], $9::numeric[], $10::varchar[])
           AS u(company_id, date, open, high, low, close, volume, delivery_volume, delivery_percentage, source)
         ON CONFLICT (company_id, date) DO UPDATE SET
           open = EXCLUDED.open,
           close = EXCLUDED.close,
           high = EXCLUDED.high,
           low = EXCLUDED.low,
           volume = EXCLUDED.volume,
           delivery_volume = EXCLUDED.delivery_volume,
           delivery_percentage = EXCLUDED.delivery_percentage,
           source = EXCLUDED.source,
           as_of = EXCLUDED.as_of
         WHERE NOT (price_history.source = 'NSE_BHAVCOPY' AND EXCLUDED.source = 'BSE_BHAVCOPY')
         RETURNING company_id`,
        [
          ids,
          tradeDates,
          openPrices,
          candleHighs,
          candleLows,
          newPrices,
          volumes,
          delVolumes,
          delPercents,
          sources,
        ],
      );
      const writtenIds = publication.rows.map((r) => r.company_id);
      const published = new Set(writtenIds);
      if (
        writtenIds.length !== published.size ||
        writtenIds.some((id) => !ids.includes(id))
      ) {
        throw new Error(
          "Price publication returned an unexpected company identity",
        );
      }
      excludedCount += ids.length - writtenIds.length;
      if (writtenIds.length > 0) {
        const master = await masterClient.query(
          `UPDATE companies AS c
           SET current_price = p.close,
               market_cap = CASE WHEN c.shares_outstanding > 0
                 THEN ROUND(c.shares_outstanding * p.close, 2) ELSE c.market_cap END,
               data_source = p.source,
               as_of = p.date,
               updated_at = CURRENT_TIMESTAMP
           FROM price_history p
           JOIN UNNEST($1::int[], $2::date[]) AS u(id, as_of)
             ON p.company_id = u.id AND p.date = u.as_of
           WHERE c.id = p.company_id AND (c.as_of IS NULL OR c.as_of <= u.as_of)`,
          [
            ids.filter((id) => published.has(id)),
            tradeDates.filter((_, i) => published.has(ids[i]!)),
          ],
        );
        newerMasterCount += writtenIds.length - (master.rowCount ?? 0);
        await masterClient.query(
          `UPDATE companies AS c
           SET high_52w = s.h52, low_52w = s.l52
           FROM (
             SELECT p.company_id, MAX(p.high) AS h52, MIN(p.low) AS l52
             FROM price_history p JOIN companies current_master ON current_master.id = p.company_id
             WHERE p.company_id = ANY($1::int[])
               AND p.date BETWEEN current_master.as_of - INTERVAL '365 days' AND current_master.as_of
             GROUP BY p.company_id
           ) AS s
           WHERE c.id = s.company_id`,
          [writtenIds],
        );
      }
      for (let row = 0; row < ids.length; row++) {
        if (!published.has(ids[row]!)) continue;
        const tradeDate = tradeDates[row]!;
        observedSources.add(sources[row]!);
        observedTradeDates.add(tradeDate);
        if (!latestTradeDate || tradeDate > latestTradeDate)
          latestTradeDate = tradeDate;
        committedSymbols.add(symbolsToInvalidate[row]!);
      }
      updatedCount += writtenIds.length;
    }

    if (updatedCount === 0 || !latestTradeDate) return;

    coverageIncomplete =
      Boolean(ticks) ||
      fixture ||
      newerMasterCount > 0 ||
      excludedCount > 0 ||
      observedTradeDates.size !== 1 ||
      latestTradeDate !== clock.date ||
      fetched.failedFeeds.length > 0;

    // Recheck the inventory before advancing whole-universe freshness. This
    // is not a substitute for a cross-store/shard reconciliation protocol.
    if (!coverageIncomplete) {
      const current = await masterClient.query<CompanySyncRow>(
        "SELECT id, symbol, isin, current_price FROM companies ORDER BY id ASC",
      );
      coverageIncomplete =
        current.rows.length !== allCompanies.length ||
        current.rows.some((row, index) => {
          const original = allCompanies[index];
          return (
            !original ||
            row.id !== original.id ||
            row.symbol !== original.symbol ||
            row.isin !== original.isin
          );
        });
    }

    await refreshMaterializedViewInTransaction(masterClient);

    const publicationSource =
      observedSources.size === 1
        ? [...observedSources][0]!
        : "NSE_BSE_BHAVCOPY";
    const details = JSON.stringify({
      publicationId,
      scheduledExecutionId: options.scheduledExecutionId ?? null,
      observedTradeDates: [...observedTradeDates].sort(),
      observedSources: [...observedSources].sort(),
      excludedCount,
      newerMasterCount,
      failedFeeds: fetched.failedFeeds,
      scope: "equity_prices",
    });
    if (!coverageIncomplete) {
      const stamp = await masterClient.query(
        `INSERT INTO dataset_freshness (dataset_key, source, as_of, last_updated, status, row_count, details)
         VALUES ('prices', $1, $2::date, CURRENT_TIMESTAMP, 'FRESH', $3, $4::jsonb)
         ON CONFLICT (dataset_key) DO UPDATE SET
           source = EXCLUDED.source, as_of = EXCLUDED.as_of, last_updated = CURRENT_TIMESTAMP,
           status = EXCLUDED.status, row_count = EXCLUDED.row_count, details = EXCLUDED.details
         WHERE dataset_freshness.as_of <= EXCLUDED.as_of`,
        [publicationSource, latestTradeDate, updatedCount, details],
      );
      if (stamp.rowCount !== 1) coverageIncomplete = true;
    }
    await masterClient.query(
      `INSERT INTO ingestion_runs (run_date, stage, status, source, row_count, message, metadata)
       VALUES ($1::date, 'PUBLISH', $2, $3, $4, $5, $6::jsonb)`,
      [
        clock.date,
        coverageIncomplete ? "PARTIAL" : "SUCCESS",
        publicationSource,
        updatedCount,
        `Atomic equity publication (excluded=${excludedCount})`,
        details,
      ],
    );
  });

  if (updatedCount === 0) {
    console.warn(
      `[Ingestion Sync]: Zero valid trading-day ticks written (excluded=${excludedCount}); skipping MV refresh and FRESH stamp.`,
    );
    return {
      updatedCount: 0,
      excludedCount,
      adapter: adapter.name,
      skippedReason: "NO_VALID_TICKS",
      ...(failedFeeds.length ? { failedFeeds } : {}),
    };
  }

  // External cache and workers only observe committed PostgreSQL state.
  try {
    await cache.invalidateCompanies([...committedSymbols], { required: true });
  } catch {
    failedFeeds.push("price_cache_invalidation");
  }

  if (options.scheduledExecutionId) {
    try {
      await runScheduledScreenAlerts(options.scheduledExecutionId);
    } catch {
      failedFeeds.push("screen_alert_worker");
    }
  } else {
    console.log("[Ingestion Sync]: Enqueuing screen alert evaluations...");
    try {
      jobQueue.enqueue("EVALUATE_SCREEN_ALERTS", {});
    } catch {
      failedFeeds.push("screen_alert_worker");
    }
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
      try {
        await refreshMaterializedView();
      } catch {
        failedFeeds.push("financials_ratio_refresh");
      }
    }
  }

  const incomplete = coverageIncomplete || failedFeeds.length > 0;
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
