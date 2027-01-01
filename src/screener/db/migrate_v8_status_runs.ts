import { pool } from "./pool.js";

export async function runV8StatusRunsMigration(): Promise<void> {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS scheduler_job_runs (
      id SERIAL PRIMARY KEY,
      job_name VARCHAR(64) NOT NULL,
      execution_id VARCHAR(120) NOT NULL,
      trigger_type VARCHAR(24) NOT NULL DEFAULT 'SCHEDULED',
      scheduled_for TIMESTAMP WITH TIME ZONE NOT NULL,
      started_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
      finished_at TIMESTAMP WITH TIME ZONE,
      duration_ms INT,
      outcome VARCHAR(24) NOT NULL DEFAULT 'RUNNING',
      affected_datasets JSONB NOT NULL DEFAULT '[]'::jsonb,
      feed_outcomes JSONB NOT NULL DEFAULT '{}'::jsonb,
      summary TEXT,
      created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
      CONSTRAINT uq_scheduler_job_exec UNIQUE (job_name, execution_id)
    );

    CREATE INDEX IF NOT EXISTS idx_scheduler_job_runs_recent
      ON scheduler_job_runs(job_name, scheduled_for DESC, started_at DESC);

    CREATE TABLE IF NOT EXISTS scheduler_monitor_state (
      id INT PRIMARY KEY DEFAULT 1,
      monitoring_started_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

    INSERT INTO scheduler_monitor_state (id, monitoring_started_at)
    VALUES (1, CURRENT_TIMESTAMP)
    ON CONFLICT (id) DO NOTHING;
  `);
}

if (
  import.meta.url === `file://${process.argv[1]}` ||
  process.argv[1]?.endsWith("migrate_v8_status_runs.ts")
) {
  runV8StatusRunsMigration()
    .then(() => {
      console.log("[Migration V8]: scheduler_job_runs ready.");
      process.exit(0);
    })
    .catch((err) => {
      console.error("[Migration V8] Failed:", err);
      process.exit(1);
    });
}
