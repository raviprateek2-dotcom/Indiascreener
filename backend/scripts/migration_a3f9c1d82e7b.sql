-- Migration: a3f9c1d82e7b
-- add analyst_consensus, risk_meter, target_price, stock_forecasts tables
-- Run with: docker exec -i fp-postgres-1 psql -U indiscreener -d indiscreener < this_file.sql

BEGIN;

-- analyst_consensus
CREATE TABLE IF NOT EXISTS market_data.analyst_consensus (
    id          SERIAL PRIMARY KEY,
    symbol      TEXT NOT NULL REFERENCES core.companies(symbol),
    date        DATE NOT NULL,
    strong_buy          INTEGER,
    buy                 INTEGER,
    hold                INTEGER,
    sell                INTEGER,
    strong_sell         INTEGER,
    total_analysts      INTEGER,
    mean_rating         NUMERIC(6,4),
    consensus_rating_value INTEGER,
    consensus_label     VARCHAR(32)
);
CREATE UNIQUE INDEX IF NOT EXISTS ix_analyst_consensus_symbol_date
    ON market_data.analyst_consensus (symbol, date);

-- risk_meter
CREATE TABLE IF NOT EXISTS market_data.risk_meter (
    id          SERIAL PRIMARY KEY,
    symbol      TEXT NOT NULL REFERENCES core.companies(symbol),
    date        DATE NOT NULL,
    category_name VARCHAR(64),
    std_dev     NUMERIC(10,4)
);
CREATE UNIQUE INDEX IF NOT EXISTS ix_risk_meter_symbol_date
    ON market_data.risk_meter (symbol, date);

-- target_price
CREATE TABLE IF NOT EXISTS market_data.target_price (
    id          SERIAL PRIMARY KEY,
    symbol      TEXT NOT NULL REFERENCES core.companies(symbol),
    date        DATE NOT NULL,
    target_mean         NUMERIC(12,2),
    target_high         NUMERIC(12,2),
    target_low          NUMERIC(12,2),
    target_median       NUMERIC(12,2),
    target_num_estimates INTEGER,
    target_std_dev      NUMERIC(10,2),
    rec_mean            NUMERIC(6,4),
    rec_num             INTEGER
);
CREATE UNIQUE INDEX IF NOT EXISTS ix_target_price_symbol_date
    ON market_data.target_price (symbol, date);

-- stock_forecasts
CREATE TABLE IF NOT EXISTS market_data.stock_forecasts (
    id              SERIAL PRIMARY KEY,
    symbol          TEXT NOT NULL REFERENCES core.companies(symbol),
    date            DATE NOT NULL,
    measure_code    VARCHAR(16) NOT NULL,
    measure_name    VARCHAR(64),
    period_type     VARCHAR(16) NOT NULL,
    data_type       VARCHAR(16) NOT NULL,
    fiscal_year     INTEGER,
    period_label    VARCHAR(16),
    mean_value      NUMERIC(20,4),
    high_value      NUMERIC(20,4),
    low_value       NUMERIC(20,4),
    num_estimates   INTEGER
);
CREATE UNIQUE INDEX IF NOT EXISTS ix_stock_forecasts_symbol_date_measure
    ON market_data.stock_forecasts (symbol, date, measure_code, period_type, data_type, fiscal_year, period_label);

-- Record this migration in alembic_version so alembic knows it ran
INSERT INTO public.alembic_version (version_num) VALUES ('a3f9c1d82e7b')
ON CONFLICT DO NOTHING;

COMMIT;
