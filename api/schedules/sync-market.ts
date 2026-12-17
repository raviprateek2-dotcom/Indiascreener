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
    const [news, phaseD] = await Promise.allSettled([
      syncDailyMarketNews(),
      syncPhaseDMarketFeeds(),
    ]);
    const newsOutcome = news.status === 'rejected' ? 'FAILED'
      : news.value.failedFeeds > 0 ? 'PARTIAL' : 'SUCCEEDED';
    const phaseDOutcome = phaseD.status === 'rejected' ? 'FAILED'
      : phaseD.value.failedFeeds.length > 0 ? 'PARTIAL' : 'SUCCEEDED';
    const failedFeeds = phaseD.status === 'fulfilled' ? phaseD.value.failedFeeds : [];
    const counts = phaseD.status === 'fulfilled' ? JSON.stringify(phaseD.value.counts) : 'unavailable';
    const newsCount = news.status === 'fulfilled' ? news.value.inserted : 'unavailable';
    return {
      outcome: newsOutcome === 'SUCCEEDED' && phaseDOutcome === 'SUCCEEDED' ? 'SUCCEEDED' : 'PARTIAL',
      summary: `Synced ${result.updatedCount} companies (${result.adapter}); news: ${newsOutcome} (${newsCount} inserted); phase D: ${phaseDOutcome}${failedFeeds.length ? ` (${failedFeeds.join(', ')})` : ''}; counts: ${counts}.`,
      feedOutcomes: {
        equities: 'SUCCEEDED',
        news: newsOutcome,
        phaseD: phaseDOutcome,
        ...Object.fromEntries(failedFeeds.map(feed => [feed, 'FAILED'])),
      },
    };
  },
));
