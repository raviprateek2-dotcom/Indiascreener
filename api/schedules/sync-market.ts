import { handleSchedule } from '@vercel/schedules';
import { runIngestionSync } from '../../src/screener/ingestion/sync.js';
import { syncDailyMarketNews } from '../../src/screener/ingestion/newsSync.js';
import { syncPhaseDMarketFeeds } from '../../src/screener/ingestion/phaseDFeeds.js';
import { recordJobRunStart, recordJobRunFinish } from '../../src/screener/analytics/statusService.js';

export const POST = handleSchedule(async (metadata) => {
  const t0 = Date.now();
  await recordJobRunStart({
    jobName: 'daily-market-sync',
    executionId: metadata.executionId,
    triggerType: 'SCHEDULED',
    scheduledFor: metadata.scheduledAt,
    affectedDatasets: ['price_history', 'institutional_flows_daily', 'index_option_chains', 'fno_ban_list', 'mutual_fund_schemes'],
  }).catch(() => {});

  try {
    const result = await runIngestionSync();
    let newsFailed = false;
    let phaseDFailed = false;
    const [newsRes, phaseDRes] = await Promise.all([
      syncDailyMarketNews().catch(() => { newsFailed = true; return { inserted: 0 }; }),
      syncPhaseDMarketFeeds().catch(() => { phaseDFailed = true; return { indexValuations: 0, fnoBan: 0, mutualFunds: 0, optionContracts: 0 }; }),
    ]);
    const outcome = newsFailed || phaseDFailed ? 'PARTIAL' : 'SUCCEEDED';
    await recordJobRunFinish({
      jobName: 'daily-market-sync',
      executionId: metadata.executionId,
      outcome,
      durationMs: Date.now() - t0,
      summary: `Synced ${result.updatedCount} companies (${result.adapter}); news=${newsRes.inserted}; phaseD=${JSON.stringify(phaseDRes)}`,
      feedOutcomes: {
        equities: 'SUCCEEDED',
        news: newsFailed ? 'FAILED' : 'SUCCEEDED',
        phaseD: phaseDFailed ? 'FAILED' : 'SUCCEEDED',
      },
    }).catch(() => {});
  } catch (err) {
    await recordJobRunFinish({
      jobName: 'daily-market-sync',
      executionId: metadata.executionId,
      outcome: 'FAILED',
      durationMs: Date.now() - t0,
      summary: err instanceof Error ? err.message.slice(0, 180) : 'Market sync failed',
    }).catch(() => {});
    throw err;
  }
});
