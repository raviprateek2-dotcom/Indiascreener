import { fileURLToPath } from 'url';
import { pool, refreshMaterializedView } from '../db/pool.js';
import { cache } from '../cache/redis.js';
import { jobQueue } from '../worker/queue.js';

export interface MarketTick {
  symbol: string;
  priceDeltaPercent: number; // e.g. +0.5% or -0.3%
  volume: number;
  deliveryPercent: number;
}

export async function runIngestionSync(ticks?: MarketTick[]): Promise<{ updatedCount: number }> {
  console.log('[Ingestion Sync]: Initiating Indian market feed sync...');

  const companiesRes = await pool.query(`SELECT id, symbol, current_price, high_52w, low_52w FROM companies`);
  let updatedCount = 0;

  for (const c of companiesRes.rows) {
    const curPrice = parseFloat(c.current_price);
    // Find custom tick or generate realistic daily drift (-1.5% to +1.5%)
    const tick = ticks?.find((t) => t.symbol === c.symbol);
    const deltaPercent = tick ? tick.priceDeltaPercent : (Math.random() * 3.0 - 1.5);
    const newPrice = Math.round(curPrice * (1 + deltaPercent / 100) * 100) / 100;
    const newHigh = Math.max(parseFloat(c.high_52w), newPrice);
    const newLow = Math.min(parseFloat(c.low_52w), newPrice);

    await pool.query(
      `UPDATE companies
       SET current_price = $1, high_52w = $2, low_52w = $3, updated_at = CURRENT_TIMESTAMP
       WHERE id = $4`,
      [newPrice, newHigh, newLow, c.id]
    );

    // Record today's price history entry
    const today = new Date().toISOString().split('T')[0];
    const volume = tick ? tick.volume : Math.round(1000000 + Math.random() * 2500000);
    const delPercent = tick ? tick.deliveryPercent : Math.round((40 + Math.random() * 30) * 100) / 100;
    const delVol = Math.round(volume * (delPercent / 100));

    await pool.query(
      `INSERT INTO price_history (company_id, date, open, high, low, close, volume, delivery_volume, delivery_percentage)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
       ON CONFLICT (company_id, date) DO UPDATE SET close = EXCLUDED.close, volume = EXCLUDED.volume`,
      [c.id, today, curPrice, Math.max(curPrice, newPrice), Math.min(curPrice, newPrice), newPrice, volume, delVol, delPercent]
    );

    // Invalidate Redis cache for this company
    await cache.invalidateCompany(c.symbol);
    updatedCount++;
  }

  // Refresh Materialized View
  console.log('[Ingestion Sync]: Refreshing mv_company_ttm_ratios materialized view...');
  await refreshMaterializedView();

  // Evaluate screen alerts
  console.log('[Ingestion Sync]: Enqueuing screen alert evaluations...');
  jobQueue.enqueue('EVALUATE_SCREEN_ALERTS', {});

  console.log(`[Ingestion Sync]: Successfully synchronized ${updatedCount} companies.`);
  return { updatedCount };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  runIngestionSync()
    .then(() => process.exit(0))
    .catch((err) => {
      console.error('[Ingestion Sync Error]:', err);
      process.exit(1);
    });
}
