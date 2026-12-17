import { handleSchedule } from '@vercel/schedules';
import { pool, refreshMaterializedView } from '../../src/screener/db/pool.js';
import { syncCompanyFromIndianApi } from '../../src/screener/ingestion/indianApiSync.js';
import { syncCompanyCreditRatings } from '../../src/screener/ingestion/phaseDFeeds.js';
import { trackScheduledJob } from '../../src/screener/analytics/scheduledJob.js';

export const POST = handleSchedule(metadata => trackScheduledJob(
  'weekly-fundamentals-sync', metadata,
  ['financial_statements', 'analyst_consensus', 'credit_rating_actions'],
  async () => {
    if (!process.env.INDIAN_API_KEY) {
      return { outcome: 'SKIPPED', summary: 'IndianAPI credentials are unavailable.' };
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
    const ratiosRefreshed = await refreshMaterializedView().then(() => true, () => false);
    await pool.query(`VACUUM ANALYZE mv_company_ttm_ratios`).catch(() => {});
    const outcome = failed > 0 && updated === 0 ? 'FAILED' : failed > 0 || !ratiosRefreshed ? 'PARTIAL' : 'SUCCEEDED';
    return {
      outcome,
      summary: `Updated=${updated}, ratings inserted=${ratingsInserted}, failed=${failed}, ratios refreshed=${ratiosRefreshed}`,
    };
  },
));
