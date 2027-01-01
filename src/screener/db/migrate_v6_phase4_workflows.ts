import { fileURLToPath } from "node:url";
import { pool } from "./pool.js";

export async function runV6Phase4Migration(): Promise<void> {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS ipo_tracker (
      id SERIAL PRIMARY KEY,
      slug VARCHAR(80) UNIQUE NOT NULL,
      company_name VARCHAR(160) NOT NULL,
      symbol VARCHAR(30),
      status VARCHAR(30) NOT NULL,
      open_date DATE,
      close_date DATE,
      allotment_date DATE,
      listing_date DATE,
      price_band_low NUMERIC(10,2),
      price_band_high NUMERIC(10,2),
      issue_size_cr NUMERIC(14,2),
      lot_size INT,
      qib_sub_x NUMERIC(8,2),
      nii_sub_x NUMERIC(8,2),
      retail_sub_x NUMERIC(8,2),
      total_sub_x NUMERIC(8,2),
      listing_price NUMERIC(10,2),
      source VARCHAR(80) NOT NULL,
      as_of DATE NOT NULL
    );

    CREATE TABLE IF NOT EXISTS mutual_fund_schemes (
      scheme_code VARCHAR(30) PRIMARY KEY,
      scheme_name TEXT NOT NULL,
      amc_name VARCHAR(120) NOT NULL,
      category VARCHAR(80) NOT NULL,
      plan_type VARCHAR(20) NOT NULL,
      option_type VARCHAR(20) NOT NULL,
      nav NUMERIC(12,4) NOT NULL,
      nav_date DATE NOT NULL,
      return_1y_pct NUMERIC(8,2),
      return_3y_pct NUMERIC(8,2),
      return_5y_pct NUMERIC(8,2),
      expense_ratio_pct NUMERIC(5,2),
      aum_cr NUMERIC(14,2),
      top_holdings_json JSONB NOT NULL DEFAULT '[]'::jsonb,
      source VARCHAR(80) NOT NULL
    );

    CREATE TABLE IF NOT EXISTS user_alert_preferences (
      user_id INT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
      filing_alerts BOOLEAN NOT NULL DEFAULT TRUE,
      corporate_action_alerts BOOLEAN NOT NULL DEFAULT TRUE,
      news_alerts BOOLEAN NOT NULL DEFAULT TRUE,
      digest_opt_out BOOLEAN NOT NULL DEFAULT FALSE,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS user_notifications (
      id SERIAL PRIMARY KEY,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      body TEXT NOT NULL,
      href TEXT,
      dedup_key VARCHAR(160),
      is_read BOOLEAN NOT NULL DEFAULT FALSE,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    ALTER TABLE user_notifications ADD COLUMN IF NOT EXISTS dedup_key VARCHAR(160);
    CREATE UNIQUE INDEX IF NOT EXISTS idx_user_notifications_dedup
      ON user_notifications(user_id, dedup_key) WHERE dedup_key IS NOT NULL;
  `);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  runV6Phase4Migration()
    .then(() => {
      console.log(
        "[Migration V6]: Phase 4 workflow tables applied successfully.",
      );
      process.exit(0);
    })
    .catch((err) => {
      console.error("[Migration V6 Error]:", err);
      process.exit(1);
    });
}
