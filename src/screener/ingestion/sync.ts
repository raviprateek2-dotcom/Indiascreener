import { fileURLToPath } from 'url';
import { pool, refreshMaterializedView } from '../db/pool.js';
import { getPricePool } from '../db/pricePool.js';
import { cache } from '../cache/redis.js';
import { jobQueue } from '../worker/queue.js';
import { getActiveMarketDataAdapter, type MarketTick } from './marketAdapter.js';
import { syncBulkAndBlockDeals, syncCorporateActions, syncCorporateAnnouncements, syncFinancialResults, syncMarketIndicesAndFiiDii, syncShareholdingPatterns } from './exchangeFeeds.js';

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
  options: { batchSize?: number } = {}
): Promise<{ updatedCount: number; adapter: string }> {
  const adapter = getActiveMarketDataAdapter();
  if (!ticks && adapter.name === 'LOCAL_DETERMINISTIC_FIXTURE' && (process.env.VERCEL === '1' || process.env.NODE_ENV === 'production')) {
    console.log('[Ingestion Sync]: Skipping synthetic LOCAL_DETERMINISTIC_FIXTURE in production to preserve real NSE_BHAVCOPY prices.');
    return { updatedCount: 0, adapter: adapter.name };
  }
  const batchSize = Math.max(1, options.batchSize ?? DEFAULT_BATCH_SIZE);
  console.log(`[Ingestion Sync]: Initiating batched sync via adapter '${adapter.name}'...`);

  const companiesRes = await pool.query<CompanySyncRow>(
    `SELECT id, symbol, current_price, high_52w, low_52w FROM companies ORDER BY id ASC`
  );
  const allCompanies = companiesRes.rows;
  const resolvedTicks = ticks ?? (await adapter.fetchDailyTicks(allCompanies.map((r) => r.symbol)));
  const tickMap = new Map(resolvedTicks.map((t) => [t.symbol.toUpperCase(), t]));
  let updatedCount = 0;

  for (let i = 0; i < allCompanies.length; i += batchSize) {
    const batch = allCompanies.slice(i, i + batchSize);

    const ids: number[] = [];
    const newPrices: number[] = [];
    const newHighs: number[] = [];
    const newLows: number[] = [];
    const tradeDates: string[] = [];
    const openPrices: number[] = [];
    const volumes: number[] = [];
    const delVolumes: number[] = [];
    const delPercents: number[] = [];

    for (const c of batch) {
      const curPrice = parseFloat(c.current_price);
      const tick = tickMap.get(c.symbol.toUpperCase());
      const deltaPercent = tick ? tick.priceDeltaPercent : 0;
      const newPrice = tick?.exactClose !== undefined
        ? Math.round(tick.exactClose * 100) / 100
        : Math.round(curPrice * (1 + deltaPercent / 100) * 100) / 100;
      const newHigh = Math.max(parseFloat(c.high_52w), tick?.exactHigh ?? newPrice, newPrice);
      const newLow = Math.min(parseFloat(c.low_52w), tick?.exactLow ?? newPrice, newPrice);
      const openPrice = tick?.exactOpen ?? curPrice;
      const today = tick?.tradeDate || new Date().toISOString().split('T')[0]!;
      const volume = tick ? tick.volume : 1500000;
      const delPercent = tick ? tick.deliveryPercent : 50;
      const delVol = Math.round(volume * (delPercent / 100));

      ids.push(c.id);
      openPrices.push(openPrice);
      newPrices.push(newPrice);
      newHighs.push(newHigh);
      newLows.push(newLow);
      tradeDates.push(today);
      volumes.push(volume);
      delVolumes.push(delVol);
      delPercents.push(delPercent);
    }

    await pool.query(
      `UPDATE companies AS c
       SET current_price = u.current_price,
           high_52w = u.high_52w,
           low_52w = u.low_52w,
           market_cap = CASE
             WHEN c.shares_outstanding > 0 THEN ROUND(c.shares_outstanding * u.current_price, 2)
             ELSE c.market_cap
           END,
           data_source = $5,
           as_of = $6::date,
           updated_at = CURRENT_TIMESTAMP
       FROM UNNEST($1::int[], $2::numeric[], $3::numeric[], $4::numeric[])
         AS u(id, current_price, high_52w, low_52w)
       WHERE c.id = u.id`,
      [ids, newPrices, newHighs, newLows, adapter.name, tradeDates[0] || new Date().toISOString().split('T')[0]!]
    );

    const candleHighs = openPrices.map((open, idx) => Math.max(open, newPrices[idx]!));
    const candleLows = openPrices.map((open, idx) => Math.min(open, newPrices[idx]!));

    const byPool = new Map<typeof pool, number[]>();
    for (let k = 0; k < ids.length; k++) {
      const targetPool = getPricePool(ids[k]!);
      const list = byPool.get(targetPool) || [];
      list.push(k);
      byPool.set(targetPool, list);
    }

    for (const [targetPool, indices] of byPool.entries()) {
      await targetPool.query(
        `INSERT INTO price_history (company_id, date, open, high, low, close, volume, delivery_volume, delivery_percentage, source)
         SELECT *, $10::varchar FROM UNNEST($1::int[], $2::date[], $3::numeric[], $4::numeric[], $5::numeric[], $6::numeric[], $7::bigint[], $8::bigint[], $9::numeric[])
         ON CONFLICT (company_id, date) DO UPDATE SET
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

    await Promise.all(batch.map((c) => cache.invalidateCompany(c.symbol)));
    updatedCount += batch.length;
  }

  console.log('[Ingestion Sync]: Refreshing mv_company_ttm_ratios materialized view...');
  await refreshMaterializedView();

  console.log('[Ingestion Sync]: Enqueuing screen alert evaluations...');
  jobQueue.enqueue('EVALUATE_SCREEN_ALERTS', {});

  try {
    const syncDate = new Date().toISOString().split('T')[0]!;
    await pool.query(
      `INSERT INTO dataset_freshness (dataset_key, source, as_of, last_updated, status, row_count)
       VALUES ('prices', $1, $2::date, CURRENT_TIMESTAMP, 'FRESH', $3)
       ON CONFLICT (dataset_key) DO UPDATE SET
         source = EXCLUDED.source,
         as_of = EXCLUDED.as_of,
         last_updated = CURRENT_TIMESTAMP,
         status = 'FRESH',
         row_count = EXCLUDED.row_count`,
      [adapter.name, syncDate, updatedCount]
    );
    await pool.query(
      `INSERT INTO ingestion_runs (run_date, stage, status, source, row_count, message)
       VALUES ($1::date, 'PUBLISH', 'SUCCESS', $2, $3, 'Batched market sync completed')`,
      [syncDate, adapter.name, updatedCount]
    );
  } catch {
    // Preserve compatibility if v3 provenance tables are not present in an isolated test DB
  }

  if (!ticks && adapter.name === 'NSE_BHAVCOPY') {
    const [dealsRes, annsRes, shpRes, finRes, idxRes, caRes] = await Promise.allSettled([
      syncBulkAndBlockDeals(),
      syncCorporateAnnouncements(),
      syncShareholdingPatterns(),
      syncFinancialResults(25, 1),
      syncMarketIndicesAndFiiDii(),
      syncCorporateActions(),
    ]);
    console.log(
      `[Ingestion Sync]: Live feeds synced (bulk_deals=${dealsRes.status === 'fulfilled' ? dealsRes.value.inserted : 'err'}, announcements=${annsRes.status === 'fulfilled' ? annsRes.value.inserted : 'err'}, shareholding=${shpRes.status === 'fulfilled' ? shpRes.value.updated : 'err'}, financials=${finRes.status === 'fulfilled' ? finRes.value.updated : 'err'}, indices=${idxRes.status === 'fulfilled' ? idxRes.value.updated : 'err'}, corp_actions=${caRes.status === 'fulfilled' ? caRes.value.inserted : 'err'}).`
    );
    if (finRes.status === 'fulfilled' && finRes.value.updated > 0) {
      await refreshMaterializedView();
    }
  }

  console.log(`[Ingestion Sync]: Successfully synchronized ${updatedCount} companies.`);
  return { updatedCount, adapter: adapter.name };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  runIngestionSync()
    .then(() => process.exit(0))
    .catch((err) => {
      console.error('[Ingestion Sync Error]:', err);
      process.exit(1);
    });
}
