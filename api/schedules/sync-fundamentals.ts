import { handleSchedule } from "@vercel/schedules";
import { refreshMaterializedView } from "../../src/screener/db/pool.js";
import { syncCompanyFromIndianApi } from "../../src/screener/ingestion/indianApiSync.js";
import { syncCompanyCreditRatings } from "../../src/screener/ingestion/phaseDFeeds.js";
import { trackScheduledJob } from "../../src/screener/analytics/scheduledJob.js";
import {
  selectFundamentalCandidates,
  recordFundamentalAttempt,
} from "../../src/screener/ingestion/fundamentalCandidates.js";
import {
  configuredIndianApiKey,
  indianApiFailureReason,
  stopIndianApiBatch,
} from "../../src/screener/ingestion/indianApiAccess.js";
import { remainingNetworkBudgetMs } from "../../src/screener/ingestion/boundedFetch.js";

export const POST = handleSchedule((metadata) =>
  trackScheduledJob(
    "weekly-fundamentals-sync",
    metadata,
    ["financial_statements", "credit_rating_actions"],
    async () => {
      if (!configuredIndianApiKey()) {
        return {
          outcome: "FAILED",
          summary: "IndianAPI CREDENTIALS_MISSING; no fundamentals fetched.",
          feedOutcomes: {
            financial_statements: "FAILED",
            credit_rating_actions: "FAILED",
          },
        };
      }

      const candidates = await selectFundamentalCandidates();
      if (candidates.length === 0) {
        return {
          outcome: "SKIPPED",
          summary:
            "No issuer due under statement/attempt freshness policy; no fundamentals fetched.",
        };
      }
      let updated = 0;
      let ratingsInserted = 0;
      let failed = 0;
      let attempted = 0;
      let ratingsChecked = 0;
      let stoppedReason: string | undefined;
      for (const row of candidates) {
        // Do not start another issuer near the shared network deadline.
        if (remainingNetworkBudgetMs() < 25_000) break;
        attempted++;
        let statementsWritten = 0;
        let ratingsWritten = 0;
        let failedIssuer = false;
        let failureReason: string | undefined;
        try {
          const result = await syncCompanyFromIndianApi(row.symbol, {
            skipMvRefresh: true,
          });
          statementsWritten =
            result.annualsUpserted + result.quarterliesUpserted;
          ratingsWritten = await syncCompanyCreditRatings(row.id, row.symbol);
          ratingsChecked++;
        } catch (err) {
          failedIssuer = true;
          failureReason = indianApiFailureReason(err);
          if (stopIndianApiBatch(err)) stoppedReason = failureReason;
          console.warn("[Vercel Schedule] Fundamentals sync failed", {
            symbol: row.symbol,
            reason: failureReason,
          });
        }
        const status = failedIssuer
          ? statementsWritten > 0
            ? "PARTIAL"
            : "FAILED"
          : statementsWritten > 0
            ? "SUCCESS"
            : "PARTIAL";
        await recordFundamentalAttempt({
          companyId: row.id,
          executionId: metadata.executionId,
          statementsWritten,
          ratingsWritten,
          status,
          ...(failureReason ? { failureReason } : {}),
        });
        if (statementsWritten > 0) updated++;
        ratingsInserted += ratingsWritten;
        if (status !== "SUCCESS") failed++;
        if (stoppedReason) break;
      }
      const ratiosRefreshed =
        updated > 0 &&
        (await refreshMaterializedView().then(
          () => true,
          () => false,
        ));
      const deferred = candidates.length - attempted;
      const outcome =
        updated === 0
          ? "FAILED"
          : failed > 0 || deferred > 0 || !ratiosRefreshed
            ? "PARTIAL"
            : "SUCCEEDED";
      return {
        outcome,
        summary: `${stoppedReason ? "IndianAPI batch stopped: " + stoppedReason + "; " : ""}Batch selected=${candidates.length}, attempted=${attempted}, statement issuers updated=${updated}, ratings inserted=${ratingsInserted}, incomplete=${failed}, deferred=${deferred}, ratios refreshed=${ratiosRefreshed}; batch only, not universe coverage.`,
        feedOutcomes: {
          financial_statements:
            updated === 0
              ? "FAILED"
              : updated < candidates.length || !ratiosRefreshed
                ? "PARTIAL"
                : "SUCCEEDED",
          credit_rating_actions:
            ratingsChecked === 0
              ? "FAILED"
              : ratingsChecked < candidates.length
                ? "PARTIAL"
                : "SUCCEEDED",
        },
      };
    },
  ),
);
