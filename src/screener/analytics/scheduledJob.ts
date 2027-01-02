import { pool } from "../db/pool.js";
import { withNetworkBudget } from "../ingestion/boundedFetch.js";
import { invalidateStatusCache, type JobOutcome } from "./statusService.js";

async function recordJobRunStart(input: {
  jobName: string;
  executionId: string;
  scheduledFor: Date;
  affectedDatasets: string[];
}): Promise<string | null> {
  const { rows } = await pool.query<{ started_at: string }>(
    `INSERT INTO scheduler_job_runs (job_name, execution_id, trigger_type, scheduled_for, started_at, outcome, affected_datasets)
     VALUES ($1, $2, 'SCHEDULED', $3, clock_timestamp(), 'RUNNING', $4::jsonb)
     ON CONFLICT (job_name, execution_id) DO UPDATE
     SET trigger_type = 'RETRY', started_at = clock_timestamp(), outcome = 'RUNNING',
         finished_at = NULL, duration_ms = NULL, summary = NULL, feed_outcomes = '{}'::jsonb
     WHERE scheduler_job_runs.outcome IN ('FAILED', 'PARTIAL')
     RETURNING started_at::text`,
    [
      input.jobName,
      input.executionId,
      input.scheduledFor.toISOString(),
      JSON.stringify(input.affectedDatasets),
    ],
  );
  await invalidateStatusCache();
  return rows[0]?.started_at ?? null;
}

async function recordJobRunFinish(input: {
  jobName: string;
  executionId: string;
  startedAt: string;
  outcome: Exclude<JobOutcome, "RUNNING">;
  durationMs: number;
  summary: string;
  feedOutcomes?: Record<string, string>;
}): Promise<void> {
  const result = await pool.query(
    `UPDATE scheduler_job_runs
     SET finished_at = CURRENT_TIMESTAMP,
         duration_ms = $3,
         outcome = $4,
         summary = $5,
         feed_outcomes = $6::jsonb
     WHERE job_name = $1 AND execution_id = $2 AND started_at = $7::timestamptz AND outcome = 'RUNNING'`,
    [
      input.jobName,
      input.executionId,
      Math.max(0, Math.round(input.durationMs)),
      input.outcome,
      input.summary.slice(0, 400),
      JSON.stringify(input.feedOutcomes ?? {}),
      input.startedAt,
    ],
  );
  if (result.rowCount !== 1)
    throw new Error("Scheduler attempt is no longer the running attempt");
  await invalidateStatusCache();
}

type JobResult = {
  outcome: Exclude<JobOutcome, "RUNNING">;
  summary: string;
  feedOutcomes?: Record<string, string>;
};

export async function trackScheduledJob(
  jobName: string,
  metadata: { executionId: string; scheduledAt: Date },
  affectedDatasets: string[],
  run: () => Promise<JobResult>,
): Promise<void> {
  const { executionId, scheduledAt: scheduledFor } = metadata;
  const start = Date.now();
  // A database error must fail the dispatch before it can perform side effects.
  // Duplicate or still-running occurrences must not overwrite an active/terminal attempt.
  const startedAt = await recordJobRunStart({
    jobName,
    executionId,
    scheduledFor,
    affectedDatasets,
  });
  if (startedAt === null) {
    console.info("[Vercel Schedule] Duplicate occurrence ignored", {
      jobName,
      executionId,
    });
    return;
  }
  const finish = async (result: JobResult) => {
    await recordJobRunFinish({
      jobName,
      executionId,
      startedAt,
      durationMs: Date.now() - start,
      ...result,
    });
    console.log("[Vercel Schedule] Job finished", {
      jobName,
      executionId,
      outcome: result.outcome,
    });
  };

  let result: JobResult;
  try {
    // Match the locally configured Fluid Compute limits. Reserve time for
    // database publication, view refresh, and terminal bookkeeping. This is a
    // network budget, not a hard deadline on database/CPU work.
    const budget =
      jobName === "daily-market-sync" || jobName === "weekly-fundamentals-sync"
        ? 180_000
        : jobName === "alert-digest"
          ? 80_000
          : 20_000;
    const remaining = budget - (Date.now() - start);
    if (remaining <= 0)
      throw new Error("Schedule consumed its network budget before dispatch");
    result = await withNetworkBudget(remaining, run);
  } catch (error) {
    // Preserve the original execution error but never silently claim terminal evidence.
    await finish({
      outcome: "FAILED",
      summary: "Job execution failed. See scheduler logs for details.",
    });
    throw error;
  }
  await finish(result);
  // The SDK returns HTTP 200 when this callback resolves. A terminal FAILED
  // result must therefore reject after its exact ledger transition is durable.
  // PARTIAL retains an acknowledgement until resumable side effects are
  // implemented; the ledger, not the HTTP status, is the completion proof.
  if (result.outcome === "FAILED")
    throw new Error("Scheduled job reported a terminal failure");
}
