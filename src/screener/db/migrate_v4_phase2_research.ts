import { fileURLToPath } from 'node:url';
import { pool } from './pool.js';

export async function runV4Phase2Migration(): Promise<void> {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS analyst_consensus (
      company_id INT PRIMARY KEY REFERENCES companies(id) ON DELETE CASCADE,
      source VARCHAR(80) NOT NULL,
      estimate_date DATE NOT NULL,
      coverage_count INT,
      mean_rating_score NUMERIC(6,2),
      consensus_label VARCHAR(40),
      strong_buy_count INT,
      buy_count INT,
      hold_count INT,
      sell_count INT,
      strong_sell_count INT,
      revisions_json JSONB NOT NULL DEFAULT '[]'::jsonb,
      fiscal_basis VARCHAR(20) NOT NULL DEFAULT 'CONSOLIDATED',
      is_estimate BOOLEAN NOT NULL DEFAULT TRUE,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS credit_rating_actions (
      id SERIAL PRIMARY KEY,
      company_id INT NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
      agency VARCHAR(80) NOT NULL,
      instrument VARCHAR(160),
      rating_scope VARCHAR(20) NOT NULL DEFAULT 'unknown',
      action VARCHAR(80) NOT NULL,
      old_grade VARCHAR(40),
      new_grade VARCHAR(40),
      outlook VARCHAR(40),
      effective_date DATE NOT NULL,
      publication_title TEXT NOT NULL,
      publication_url TEXT,
      source VARCHAR(80) NOT NULL DEFAULT 'INDIAN_API',
      as_of DATE NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
      UNIQUE (company_id, agency, effective_date, publication_title)
    );

    CREATE INDEX IF NOT EXISTS idx_credit_rating_actions_company_date
      ON credit_rating_actions(company_id, effective_date DESC);

    CREATE TABLE IF NOT EXISTS company_technicals (
      company_id INT PRIMARY KEY REFERENCES companies(id) ON DELETE CASCADE,
      as_of_date DATE,
      session_count INT NOT NULL DEFAULT 0,
      rsi_14 NUMERIC(8,2),
      sma_50 NUMERIC(14,2),
      sma_200 NUMERIC(14,2),
      macd_line NUMERIC(14,4),
      macd_signal NUMERIC(14,4),
      return_1d_pct NUMERIC(8,2),
      return_1m_pct NUMERIC(8,2),
      volume_20d_avg BIGINT,
      price_series_type VARCHAR(30) NOT NULL DEFAULT 'raw_exchange_ohlc',
      has_corporate_action_in_window BOOLEAN NOT NULL DEFAULT FALSE,
      source VARCHAR(80) NOT NULL DEFAULT 'EXCHANGE_BHAVCOPY',
      updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
    );
  `);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  runV4Phase2Migration()
    .then(() => {
      console.log('[Migration V4]: Phase 2 tables applied successfully.');
      process.exit(0);
    })
    .catch((err) => {
      console.error('[Migration V4 Error]:', err);
      process.exit(1);
    });
}
