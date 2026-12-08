import { handleSchedule } from '@vercel/schedules';
import { runIngestionSync } from '../../src/screener/ingestion/sync.js';
import { syncDailyMarketNews } from '../../src/screener/ingestion/newsSync.js';

export const POST = handleSchedule(async (metadata) => {
  console.log(
    `[Vercel Schedule] ${metadata.name} run ${metadata.executionId} scheduledAt=${metadata.scheduledAt.toISOString()}`
  );
  const result = await runIngestionSync();
  const newsRes = await syncDailyMarketNews().catch((err) => {
    console.warn('[Vercel Schedule] News sync warning:', err);
    return { inserted: 0 };
  });
  console.log(`[Vercel Schedule] Synchronized ${result.updatedCount} companies via ${result.adapter}; newsInserted=${newsRes.inserted}`);
});
