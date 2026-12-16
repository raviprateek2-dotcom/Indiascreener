import { handleSchedule } from '@vercel/schedules';
import { pool, refreshMaterializedView } from '../../src/screener/db/pool.js';
import { syncCompanyFromIndianApi } from '../../src/screener/ingestion/indianApiSync.js';
import { syncCompanyCreditRatings } from '../../src/screener/ingestion/phaseDFeeds.js';

export const POST = handleSchedule(async (metadata) => {
  console.log(
    `[Vercel Schedule] ${metadata.name} run ${metadata.executionId} scheduledAt=${metadata.scheduledAt.toISOString()}`,
  );
  if (!process.env.INDIAN_API_KEY) {
    console.log('[Vercel Schedule] Skipping fundamentals sync: INDIAN_API_KEY not configured.');
    return;
  }

  const staleRes = await pool.query<{ id: number; symbol: string }>(
    `SELECT id, symbol FROM companies
     WHERE updated_at < NOW() - INTERVAL '6 days'
     ORDER BY market_cap DESC NULLS LAST, updated_at ASC
     LIMIT 20`,
  );

  let updated = 0;
  let ratingsInserted = 0;
  let failed = 0;
  for (const row of staleRes.rows) {
    try {
      await syncCompanyFromIndianApi(row.symbol, { skipMvRefresh: true });
      ratingsInserted += await syncCompanyCreditRatings(row.id, row.symbol);
      updated++;
    } catch (err) {
      failed++;
      console.warn(`[Vercel Schedule] Fundamentals sync failed for ${row.symbol}:`, err);
    }
  }
  await refreshMaterializedView().catch(() => {});
  await pool.query(`VACUUM ANALYZE mv_company_ttm_ratios`).catch(() => {});
  console.log(`[Vercel Schedule] Weekly fundamentals sync complete: updated=${updated}, ratingsInserted=${ratingsInserted}, failed=${failed}`);
});
