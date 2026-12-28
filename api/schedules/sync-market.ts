import { handleSchedule } from '@vercel/schedules';
import { runIngestionSync } from '../../src/screener/ingestion/sync.js';
import { syncDailyMarketNews } from '../../src/screener/ingestion/newsSync.js';
import { syncPhaseDMarketFeeds } from '../../src/screener/ingestion/phaseDFeeds.js';
import { trackScheduledJob } from '../../src/screener/analytics/scheduledJob.js';

export const POST = handleSchedule(metadata => trackScheduledJob(
  'daily-market-sync', metadata,
  ['price_history', 'institutional_flows_daily', 'index_option_chains', 'fno_ban_list', 'mutual_fund_schemes'],
  async () => {
    const result = await runIngestionSync();
    if (result.skippedReason === 'NON_TRADING_DAY') {
      return {
        outcome: 'SUCCEEDED',
        summary: `Skipped market sync on non-trading day (${result.adapter}); no price bars written.`,
        feedOutcomes: { equities: 'SKIPPED', news: 'SKIPPED', phaseD: 'SKIPPED' },
      };
    }
    if (result.skippedReason === 'NO_VALID_TICKS') {
      return {
        outcome: 'PARTIAL',
        summary: `No valid trading-day ticks written (${result.adapter}, excluded=${result.excludedCount ?? 0}); freshness unchanged.`,
        feedOutcomes: { equities: 'SKIPPED', news: 'SKIPPED', phaseD: 'SKIPPED' },
      };
    }
    const [news, phaseD] = await Promise.allSettled([
      syncDailyMarketNews(),
      syncPhaseDMarketFeeds(),
    ]);
    const syncFailedFeeds = result.failedFeeds ?? [];
    const newsOutcome = news.status === 'rejected' ? 'FAILED'
      : news.value.failedFeeds > 0 ? 'PARTIAL' : 'SUCCEEDED';
    const phaseDOutcome = phaseD.status === 'rejected' ? 'FAILED'
      : phaseD.value.failedFeeds.length > 0 ? 'PARTIAL' : 'SUCCEEDED';
    const failedFeeds = phaseD.status === 'fulfilled' ? phaseD.value.failedFeeds : [];
    const counts = phaseD.status === 'fulfilled' ? JSON.stringify(phaseD.value.counts) : 'unavailable';
    const newsCount = news.status === 'fulfilled' ? news.value.inserted : 'unavailable';
    const allFeedsSucceeded = syncFailedFeeds.length === 0 && newsOutcome === 'SUCCEEDED' && phaseDOutcome === 'SUCCEEDED';
    return {
      outcome: allFeedsSucceeded ? 'SUCCEEDED' : 'PARTIAL',
      summary: `Synced ${result.updatedCount} companies (${result.adapter}${syncFailedFeeds.length ? `, failed: ${syncFailedFeeds.join(', ')}` : ''}); news: ${newsOutcome} (${newsCount} inserted); phase D: ${phaseDOutcome}${failedFeeds.length ? ` (${failedFeeds.join(', ')})` : ''}; counts: ${counts}.`,
      feedOutcomes: {
        equities: syncFailedFeeds.length === 0 ? 'SUCCEEDED' : 'PARTIAL',
        news: newsOutcome,
        phaseD: phaseDOutcome,
        ...Object.fromEntries([...syncFailedFeeds, ...failedFeeds].map(feed => [feed, 'FAILED'])),
      },
    };
  },
));
