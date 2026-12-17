import { pool } from '../db/pool.js';
import { invalidateStatusCache, type JobOutcome } from './statusService.js';

async function recordJobRunStart(input: {
  jobName: string;
  executionId: string;
  scheduledFor: Date;
  affectedDatasets: string[];
}): Promise<string> {
  const { rows } = await pool.query<{ started_at: string }>(
    `INSERT INTO scheduler_job_runs (job_name, execution_id, trigger_type, scheduled_for, started_at, outcome, affected_datasets)
     VALUES ($1, $2, 'SCHEDULED', $3, clock_timestamp(), 'RUNNING', $4::jsonb)
     ON CONFLICT (job_name, execution_id) DO UPDATE
     SET trigger_type = 'RETRY', started_at = clock_timestamp(), outcome = 'RUNNING',
         finished_at = NULL, duration_ms = NULL, summary = NULL, feed_outcomes = '{}'::jsonb
     RETURNING started_at::text`,
    [
      input.jobName,
      input.executionId,
      input.scheduledFor.toISOString(),
      JSON.stringify(input.affectedDatasets),
    ],
  );
  await invalidateStatusCache();
  const attempt = rows[0];
  if (!attempt) throw new Error('Scheduler run was not recorded');
  return attempt.started_at;
}

async function recordJobRunFinish(input: {
  jobName: string;
  executionId: string;
  startedAt: string;
  outcome: Exclude<JobOutcome, 'RUNNING'>;
  durationMs: number;
  summary: string;
  feedOutcomes?: Record<string, string>;
}): Promise<void> {
  await pool.query(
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
  await invalidateStatusCache();
}

type JobResult = {
  outcome: Exclude<JobOutcome, 'RUNNING'>;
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
  const startedAt = await recordJobRunStart({ jobName, executionId, scheduledFor, affectedDatasets }).catch(() => {
    console.warn('[Vercel Schedule] Could not record start', { jobName, executionId });
    return null;
  });

  const finish = async (result: JobResult) => {
    console.log('[Vercel Schedule] Job finished', { jobName, executionId, outcome: result.outcome });
    if (startedAt === null) return;
    await recordJobRunFinish({ jobName, executionId, startedAt, durationMs: Date.now() - start, ...result }).catch(() => {
      console.warn('[Vercel Schedule] Could not record finish', { jobName, executionId });
    });
  };

  try {
    await finish(await run());
  } catch (error) {
    await finish({ outcome: 'FAILED', summary: 'Job execution failed. See scheduler logs for details.' });
    throw error;
  }
}
