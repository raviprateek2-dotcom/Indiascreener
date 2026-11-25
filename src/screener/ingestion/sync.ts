import { fileURLToPath } from 'url';
import { pool, refreshMaterializedView } from '../db/pool.js';
import { cache } from '../cache/redis.js';
import { jobQueue } from '../worker/queue.js';
import { getActiveMarketDataAdapter, type MarketTick } from './marketAdapter.js';

export type { MarketTick };

export async function runIngestionSync(ticks?: MarketTick[]): Promise<{ updatedCount: number; adapter: string }> {
  const adapter = getActiveMarketDataAdapter();
  console.log(`[Ingestion Sync]: Initiating sync via adapter '${adapter.name}'...`);

  const companiesRes = await pool.query<{ id: number; symbol: string; current_price: string; high_52w: string; low_52w: string }>(
    `SELECT id, symbol, current_price, high_52w, low_52w FROM companies LIMIT 100`
  );
  const resolvedTicks = ticks ?? (await adapter.fetchDailyTicks(companiesRes.rows.map((r) => r.symbol)));
  const tickMap = new Map(resolvedTicks.map((t) => [t.symbol.toUpperCase(), t]));
  let updatedCount = 0;

  for (const c of companiesRes.rows) {
    const curPrice = parseFloat(c.current_price);
    const tick = tickMap.get(c.symbol.toUpperCase());
    const deltaPercent = tick ? tick.priceDeltaPercent : 0;
    const newPrice = Math.round(curPrice * (1 + deltaPercent / 100) * 100) / 100;
    const newHigh = Math.max(parseFloat(c.high_52w), newPrice);
    const newLow = Math.min(parseFloat(c.low_52w), newPrice);

    await pool.query(
      `UPDATE companies
       SET current_price = $1, high_52w = $2, low_52w = $3, updated_at = CURRENT_TIMESTAMP
       WHERE id = $4`,
      [newPrice, newHigh, newLow, c.id]
    );

    const today = tick?.tradeDate || new Date().toISOString().split('T')[0];
    const volume = tick ? tick.volume : 1500000;
    const delPercent = tick ? tick.deliveryPercent : 50;
    const delVol = Math.round(volume * (delPercent / 100));

    await pool.query(
      `INSERT INTO price_history (company_id, date, open, high, low, close, volume, delivery_volume, delivery_percentage)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
       ON CONFLICT (company_id, date) DO UPDATE SET close = EXCLUDED.close, volume = EXCLUDED.volume`,
      [c.id, today, curPrice, Math.max(curPrice, newPrice), Math.min(curPrice, newPrice), newPrice, volume, delVol, delPercent]
    );

    await cache.invalidateCompany(c.symbol);
    updatedCount++;
  }

  console.log('[Ingestion Sync]: Refreshing mv_company_ttm_ratios materialized view...');
  await refreshMaterializedView();

  console.log('[Ingestion Sync]: Enqueuing screen alert evaluations...');
  jobQueue.enqueue('EVALUATE_SCREEN_ALERTS', {});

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
