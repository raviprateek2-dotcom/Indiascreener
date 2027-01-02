import { fileURLToPath } from "url";
import { pool } from "./pool.js";

export async function runV3ProvenanceMigration(): Promise<void> {
  console.log(
    "[Migration V3]: Applying provenance, freshness, and ingestion audit schema...",
  );

  await pool.query(`
    -- 1. Provenance columns on core market/filings tables
    ALTER TABLE companies ADD COLUMN IF NOT EXISTS data_source VARCHAR(80) NOT NULL DEFAULT 'SEED_FIXTURE';
    ALTER TABLE companies ADD COLUMN IF NOT EXISTS as_of DATE;

    ALTER TABLE price_history ADD COLUMN IF NOT EXISTS source VARCHAR(80) NOT NULL DEFAULT 'SEED_FIXTURE';
    ALTER TABLE price_history ADD COLUMN IF NOT EXISTS as_of DATE;

    ALTER TABLE bulk_block_deals ADD COLUMN IF NOT EXISTS source VARCHAR(80) NOT NULL DEFAULT 'NSE_BSE_BULK_DEALS';
    ALTER TABLE bulk_block_deals ADD COLUMN IF NOT EXISTS as_of DATE;

    ALTER TABLE shareholding_patterns ADD COLUMN IF NOT EXISTS source VARCHAR(80) NOT NULL DEFAULT 'NSE_SHP';
    ALTER TABLE shareholding_patterns ADD COLUMN IF NOT EXISTS as_of DATE;

    ALTER TABLE documents_and_filings ADD COLUMN IF NOT EXISTS source VARCHAR(80) NOT NULL DEFAULT 'EXCHANGE_FILINGS';
    ALTER TABLE documents_and_filings ADD COLUMN IF NOT EXISTS as_of DATE;

    -- 2. Dataset Freshness Registry (drives /status and status.json)
    CREATE TABLE IF NOT EXISTS dataset_freshness (
      dataset_key VARCHAR(50) PRIMARY KEY,
      source VARCHAR(80) NOT NULL,
      as_of DATE NOT NULL,
      last_updated TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
      status VARCHAR(20) NOT NULL DEFAULT 'FRESH',
      row_count INT NOT NULL DEFAULT 0,
      details JSONB NOT NULL DEFAULT '{}'::jsonb
    );

    -- 3. Idempotent Ingestion Run Audit Log
    CREATE TABLE IF NOT EXISTS ingestion_runs (
      id SERIAL PRIMARY KEY,
      run_date DATE NOT NULL,
      stage VARCHAR(30) NOT NULL, -- 'INGEST', 'VALIDATE', 'PUBLISH', 'BACKFILL'
      status VARCHAR(30) NOT NULL, -- 'SUCCESS', 'SKIPPED_HOLIDAY', 'FAILED'
      source VARCHAR(80) NOT NULL,
      row_count INT NOT NULL DEFAULT 0,
      message TEXT,
      metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
      created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

    CREATE INDEX IF NOT EXISTS idx_ingestion_runs_date_stage ON ingestion_runs(run_date DESC, stage);
  `);

  console.log(
    "[Migration V3]: Provenance & freshness schema applied successfully.",
  );
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  runV3ProvenanceMigration()
    .then(() => process.exit(0))
    .catch((err) => {
      console.error("[Migration V3 Error]:", err);
      process.exit(1);
    });
}
