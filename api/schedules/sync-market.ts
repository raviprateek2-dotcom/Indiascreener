import { handleSchedule } from '@vercel/schedules';
import { runIngestionSync } from '../../src/screener/ingestion/sync.js';
import { syncDailyMarketNews } from '../../src/screener/ingestion/newsSync.js';
import { syncPhaseDMarketFeeds } from '../../src/screener/ingestion/phaseDFeeds.js';

export const POST = handleSchedule(async (metadata) => {
  console.log(
    `[Vercel Schedule] ${metadata.name} run ${metadata.executionId} scheduledAt=${metadata.scheduledAt.toISOString()}`
  );
  const result = await runIngestionSync();
  const [newsRes, phaseDRes] = await Promise.all([
    syncDailyMarketNews().catch((err) => {
      console.warn('[Vercel Schedule] News sync warning:', err);
      return { inserted: 0 };
    }),
    syncPhaseDMarketFeeds().catch((err) => {
      console.warn('[Vercel Schedule] Phase D sync warning:', err);
      return { indexValuations: 0, fnoBan: 0, mutualFunds: 0, optionContracts: 0 };
    }),
  ]);
  console.log(
    `[Vercel Schedule] Synchronized ${result.updatedCount} companies via ${result.adapter}; newsInserted=${newsRes.inserted}; phaseD=${JSON.stringify(phaseDRes)}`
  );
});
