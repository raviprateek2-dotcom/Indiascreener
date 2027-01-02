import { fileURLToPath } from "node:url";
import { pool } from "./pool.js";

export async function runV7Phase5Migration(): Promise<void> {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS index_option_chains (
      index_symbol VARCHAR(30) NOT NULL,
      expiry_date DATE NOT NULL,
      strike_price NUMERIC(12,2) NOT NULL,
      option_type VARCHAR(4) NOT NULL,
      ltp NUMERIC(12,2),
      open_interest BIGINT,
      oi_change BIGINT,
      volume BIGINT,
      implied_vol_pct NUMERIC(6,2),
      delta NUMERIC(8,4),
      gamma NUMERIC(8,6),
      theta NUMERIC(8,4),
      vega NUMERIC(8,4),
      snapshot_time TIMESTAMPTZ NOT NULL,
      source VARCHAR(80) NOT NULL,
      PRIMARY KEY (index_symbol, expiry_date, strike_price, option_type)
    );

    CREATE TABLE IF NOT EXISTS fno_ban_list (
      exchange_date DATE NOT NULL,
      symbol VARCHAR(30) NOT NULL,
      mwpl_pct NUMERIC(6,2),
      status VARCHAR(30) NOT NULL,
      source VARCHAR(80) NOT NULL,
      PRIMARY KEY (exchange_date, symbol)
    );

    CREATE TABLE IF NOT EXISTS mtf_eligibility (
      effective_date DATE NOT NULL,
      symbol VARCHAR(30) NOT NULL,
      exchange VARCHAR(10) NOT NULL,
      eligible BOOLEAN NOT NULL,
      haircut_pct NUMERIC(6,2),
      source VARCHAR(80) NOT NULL,
      PRIMARY KEY (effective_date, symbol, exchange)
    );

    CREATE TABLE IF NOT EXISTS slb_data (
      obs_date DATE NOT NULL,
      venue VARCHAR(10) NOT NULL,
      instrument VARCHAR(40) NOT NULL,
      tenor VARCHAR(20) NOT NULL,
      lending_fee_pct NUMERIC(6,2),
      volume_shares BIGINT,
      units VARCHAR(30) NOT NULL DEFAULT 'SHARES',
      source VARCHAR(80) NOT NULL,
      PRIMARY KEY (obs_date, venue, instrument, tenor)
    );

    CREATE TABLE IF NOT EXISTS commodity_snapshots (
      exchange VARCHAR(20) NOT NULL,
      contract_symbol VARCHAR(40) NOT NULL,
      expiry_date DATE NOT NULL,
      ltp NUMERIC(12,2) NOT NULL,
      unit VARCHAR(30) NOT NULL,
      open_interest BIGINT,
      obs_time TIMESTAMPTZ NOT NULL,
      source VARCHAR(80) NOT NULL,
      PRIMARY KEY (exchange, contract_symbol, expiry_date)
    );
  `);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  runV7Phase5Migration()
    .then(() => {
      console.log(
        "[Migration V7]: Phase 5 derivatives & commodities tables applied successfully.",
      );
      process.exit(0);
    })
    .catch((err) => {
      console.error("[Migration V7 Error]:", err);
      process.exit(1);
    });
}
