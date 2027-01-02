import { fileURLToPath } from "node:url";
import { pool } from "./pool.js";

export async function runV5Phase3Migration(): Promise<void> {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS institutional_flows_daily (
      flow_date DATE NOT NULL,
      category VARCHAR(20) NOT NULL,
      gross_buy_cr NUMERIC(14,2),
      gross_sell_cr NUMERIC(14,2),
      net_flow_cr NUMERIC(14,2) NOT NULL,
      cumulative_30d_cr NUMERIC(14,2),
      source VARCHAR(80) NOT NULL,
      as_of DATE NOT NULL,
      PRIMARY KEY (flow_date, category)
    );

    CREATE TABLE IF NOT EXISTS sector_fpi_flows (
      period_end DATE NOT NULL,
      period_type VARCHAR(20) NOT NULL DEFAULT 'FORTNIGHTLY',
      sector_name VARCHAR(120) NOT NULL,
      net_flow_cr NUMERIC(14,2) NOT NULL,
      auc_cr NUMERIC(14,2),
      unit VARCHAR(20) NOT NULL DEFAULT 'INR_CR',
      definition_note TEXT,
      source VARCHAR(80) NOT NULL,
      PRIMARY KEY (period_end, period_type, sector_name)
    );

    CREATE TABLE IF NOT EXISTS index_valuation_history (
      index_symbol VARCHAR(40) NOT NULL,
      obs_date DATE NOT NULL,
      close_value NUMERIC(12,2),
      pe_ratio NUMERIC(8,2),
      pb_ratio NUMERIC(8,2),
      dividend_yield NUMERIC(8,2),
      source VARCHAR(80) NOT NULL,
      PRIMARY KEY (index_symbol, obs_date)
    );

    CREATE TABLE IF NOT EXISTS india_vix_history (
      obs_date DATE PRIMARY KEY,
      open_value NUMERIC(8,4),
      high_value NUMERIC(8,4),
      low_value NUMERIC(8,4),
      close_value NUMERIC(8,4) NOT NULL,
      prev_close NUMERIC(8,4),
      change_pct NUMERIC(8,2),
      cadence VARCHAR(30) NOT NULL DEFAULT 'DAILY_EOD',
      source VARCHAR(80) NOT NULL
    );

    CREATE TABLE IF NOT EXISTS index_constituent_membership (
      id SERIAL PRIMARY KEY,
      index_symbol VARCHAR(40) NOT NULL,
      company_id INT REFERENCES companies(id) ON DELETE CASCADE,
      symbol VARCHAR(30) NOT NULL,
      weight_pct NUMERIC(8,3),
      effective_from DATE NOT NULL,
      effective_to DATE,
      source_event VARCHAR(160),
      archive_complete BOOLEAN NOT NULL DEFAULT TRUE,
      source VARCHAR(80) NOT NULL,
      UNIQUE (index_symbol, symbol, effective_from)
    );

    CREATE INDEX IF NOT EXISTS idx_index_membership_lookup
      ON index_constituent_membership(index_symbol, effective_from, effective_to);
  `);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  runV5Phase3Migration()
    .then(() => {
      console.log(
        "[Migration V5]: Phase 3 market context tables applied successfully.",
      );
      process.exit(0);
    })
    .catch((err) => {
      console.error("[Migration V5 Error]:", err);
      process.exit(1);
    });
}
