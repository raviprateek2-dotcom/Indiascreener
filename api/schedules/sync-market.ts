import { handleSchedule } from "@vercel/schedules";
import { runIngestionSync } from "../../src/screener/ingestion/sync.js";
import { syncDailyMarketNews } from "../../src/screener/ingestion/newsSync.js";
import { syncPhaseDMarketFeeds } from "../../src/screener/ingestion/phaseDFeeds.js";
import { trackScheduledJob } from "../../src/screener/analytics/scheduledJob.js";

export const POST = handleSchedule((metadata) =>
  trackScheduledJob(
    "daily-market-sync",
    metadata,
    [
      "price_history",
      "institutional_flows_daily",
      "index_option_chains",
      "fno_ban_list",
      "mutual_fund_schemes",
    ],
    async () => {
      const result = await runIngestionSync(undefined, {
        scheduledExecutionId: metadata.executionId,
        now: metadata.scheduledAt,
      });
      if (result.skippedReason === "NON_TRADING_DAY") {
        return {
          outcome: "SKIPPED",
          summary: `Skipped market sync on non-trading day (${result.adapter}); no price bars written.`,
          feedOutcomes: {
            equities: "SKIPPED",
            news: "SKIPPED",
            phaseD: "SKIPPED",
          },
        };
      }
      if (
        result.skippedReason === "NO_VALID_TICKS" &&
        result.adapter === "LOCAL_DETERMINISTIC_FIXTURE"
      ) {
        return {
          outcome: "PARTIAL",
          summary: `No valid trading-day ticks written (${result.adapter}, excluded=${result.excludedCount ?? 0}); freshness unchanged.`,
          feedOutcomes: {
            equities: "SKIPPED",
            news: "SKIPPED",
            phaseD: "SKIPPED",
          },
        };
      }
      const [news, phaseD] = await Promise.allSettled([
        syncDailyMarketNews(),
        syncPhaseDMarketFeeds(),
      ]);
      const syncFailedFeeds = result.failedFeeds ?? [];
      const newsOutcome =
        news.status === "rejected"
          ? "FAILED"
          : news.value.failedFeeds > 0
            ? "PARTIAL"
            : "SUCCEEDED";
      const phaseDOutcome =
        phaseD.status === "rejected"
          ? "FAILED"
          : phaseD.value.failedFeeds.length > 0 ||
              phaseD.value.unconfirmedFeeds.length > 0
            ? "PARTIAL"
            : "SUCCEEDED";
      const failedFeeds =
        phaseD.status === "fulfilled" ? phaseD.value.failedFeeds : [];
      const unconfirmedFeeds =
        phaseD.status === "fulfilled" ? phaseD.value.unconfirmedFeeds : [];
      const providerFailures =
        phaseD.status === "fulfilled"
          ? Object.entries(phaseD.value.failureReasons ?? {})
              .map(([feed, reason]) => feed + "=" + reason)
              .join(", ")
          : "";
      const counts =
        phaseD.status === "fulfilled"
          ? JSON.stringify(phaseD.value.counts)
          : "unavailable";
      const newsCount =
        news.status === "fulfilled" ? news.value.inserted : "unavailable";
      const equitiesSucceeded =
        result.updatedCount > 0 &&
        !result.skippedReason &&
        !result.coverageIncomplete &&
        !syncFailedFeeds.some(
          (feed) => feed === "nse_equities" || feed === "bse_equities",
        ) &&
        !(result.excludedCount > 0);
      const allFeedsSucceeded =
        equitiesSucceeded &&
        syncFailedFeeds.length === 0 &&
        newsOutcome === "SUCCEEDED" &&
        phaseDOutcome === "SUCCEEDED";
      return {
        outcome: allFeedsSucceeded ? "SUCCEEDED" : "PARTIAL",
        summary: `${providerFailures ? "IndianAPI: " + providerFailures + "; " : ""}Synced ${result.updatedCount} companies (excluded=${result.excludedCount ?? 0}; ${result.adapter}${syncFailedFeeds.length ? `, failed: ${syncFailedFeeds.join(", ")}` : ""}); news: ${newsOutcome} (${newsCount} inserted); phase D: ${phaseDOutcome}${failedFeeds.length ? ` (failed: ${failedFeeds.join(", ")})` : ""}${unconfirmedFeeds.length ? ` (unconfirmed: ${unconfirmedFeeds.join(", ")})` : ""}; counts: ${counts}.`,
        feedOutcomes: {
          equities: equitiesSucceeded
            ? "SUCCEEDED"
            : result.updatedCount === 0
              ? "FAILED"
              : "PARTIAL",
          news: newsOutcome,
          phaseD: phaseDOutcome,
          screen_alert_worker:
            result.updatedCount === 0
              ? "SKIPPED"
              : syncFailedFeeds.includes("screen_alert_worker")
                ? "FAILED"
                : "SUCCEEDED",
          ...Object.fromEntries(
            unconfirmedFeeds.map((feed) => [feed, "PARTIAL"]),
          ),
          ...Object.fromEntries(
            [...syncFailedFeeds, ...failedFeeds].map((feed) => [
              feed,
              "FAILED",
            ]),
          ),
        },
      };
    },
  ),
);
