import { handleSchedule } from '@vercel/schedules';
import { runIngestionSync } from '../../src/screener/ingestion/sync.js';

export const POST = handleSchedule(async (metadata) => {
  console.log(
    `[Vercel Schedule] ${metadata.name} run ${metadata.executionId} scheduledAt=${metadata.scheduledAt.toISOString()}`
  );
  const result = await runIngestionSync();
  console.log(`[Vercel Schedule] Synchronized ${result.updatedCount} companies via ${result.adapter}`);
});
