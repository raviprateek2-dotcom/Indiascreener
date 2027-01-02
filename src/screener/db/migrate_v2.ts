import { pool } from "./pool.js";

export async function runV2Migration(): Promise<void> {
  console.log("[Migration V2]: Running V2 schema migrations...");

  await pool.query(`
    -- 1. Extend Companies Table
    ALTER TABLE companies ADD COLUMN IF NOT EXISTS macro_sector VARCHAR(100);
    ALTER TABLE companies ADD COLUMN IF NOT EXISTS basic_industry VARCHAR(100);
    ALTER TABLE companies ADD COLUMN IF NOT EXISTS market_cap_rank INT;
    ALTER TABLE companies ADD COLUMN IF NOT EXISTS is_sme BOOLEAN DEFAULT FALSE;
    ALTER TABLE companies ADD COLUMN IF NOT EXISTS is_etf BOOLEAN DEFAULT FALSE;
    ALTER TABLE companies ADD COLUMN IF NOT EXISTS altman_z_score NUMERIC(8, 2);
    ALTER TABLE companies ADD COLUMN IF NOT EXISTS beneish_m_score NUMERIC(8, 2);
    ALTER TABLE companies ADD COLUMN IF NOT EXISTS piotroski_score INT;

    CREATE INDEX IF NOT EXISTS idx_companies_macro_sector ON companies(macro_sector);
    CREATE INDEX IF NOT EXISTS idx_companies_basic_industry ON companies(basic_industry);
    CREATE INDEX IF NOT EXISTS idx_companies_mcap_rank ON companies(market_cap_rank);

    -- 2. Market Indices Table
    CREATE TABLE IF NOT EXISTS market_indices (
        id SERIAL PRIMARY KEY,
        symbol VARCHAR(50) UNIQUE NOT NULL,
        name VARCHAR(100) NOT NULL,
        category VARCHAR(30) NOT NULL, -- 'BROAD', 'SECTORAL', 'THEMATIC'
        current_value NUMERIC(12, 2) NOT NULL,
        change_pts NUMERIC(10, 2) NOT NULL DEFAULT 0,
        change_pct NUMERIC(6, 2) NOT NULL DEFAULT 0,
        pe_ratio NUMERIC(8, 2) DEFAULT 0,
        pb_ratio NUMERIC(8, 2) DEFAULT 0,
        dividend_yield NUMERIC(6, 2) DEFAULT 0,
        high_52w NUMERIC(12, 2) NOT NULL DEFAULT 0,
        low_52w NUMERIC(12, 2) NOT NULL DEFAULT 0,
        updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
    );

    -- 3. Sector-Specific Operational KPIs Table
    CREATE TABLE IF NOT EXISTS operational_kpis (
        id SERIAL PRIMARY KEY,
        company_id INT NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
        metric_name VARCHAR(100) NOT NULL,
        metric_value VARCHAR(100) NOT NULL,
        unit VARCHAR(30) NOT NULL,
        period_end VARCHAR(30) NOT NULL,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
    );
    CREATE INDEX IF NOT EXISTS idx_operational_kpis_company ON operational_kpis(company_id);

    -- 4. Super Investors Table
    CREATE TABLE IF NOT EXISTS super_investors (
        id SERIAL PRIMARY KEY,
        name VARCHAR(150) UNIQUE NOT NULL,
        avatar_url VARCHAR(255),
        portfolio_value_cr NUMERIC(14, 2) NOT NULL DEFAULT 0,
        num_stocks INT NOT NULL DEFAULT 0,
        style VARCHAR(100) NOT NULL DEFAULT 'Value Investing',
        description TEXT
    );

    -- 5. Super Investor Holdings Table
    CREATE TABLE IF NOT EXISTS super_investor_holdings (
        id SERIAL PRIMARY KEY,
        investor_id INT NOT NULL REFERENCES super_investors(id) ON DELETE CASCADE,
        company_id INT NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
        holding_percent NUMERIC(6, 2) NOT NULL,
        value_cr NUMERIC(12, 2) NOT NULL,
        quarter_end DATE NOT NULL,
        change_pct NUMERIC(6, 2) DEFAULT 0,
        UNIQUE (investor_id, company_id, quarter_end)
    );
    CREATE INDEX IF NOT EXISTS idx_super_holdings_investor ON super_investor_holdings(investor_id);
    CREATE INDEX IF NOT EXISTS idx_super_holdings_company ON super_investor_holdings(company_id);

    -- 6. Bulk & Block Deals Table
    CREATE TABLE IF NOT EXISTS bulk_block_deals (
        id SERIAL PRIMARY KEY,
        company_id INT NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
        deal_date DATE NOT NULL,
        client_name VARCHAR(255) NOT NULL,
        deal_type VARCHAR(10) NOT NULL, -- 'BUY' | 'SELL'
        quantity BIGINT NOT NULL,
        trade_price NUMERIC(12, 2) NOT NULL,
        value_cr NUMERIC(12, 2) NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_bulk_deals_date ON bulk_block_deals(deal_date DESC);
    CREATE INDEX IF NOT EXISTS idx_bulk_deals_company ON bulk_block_deals(company_id);

    CREATE TABLE IF NOT EXISTS mcp_oauth_links (
        id SERIAL PRIMARY KEY,
        user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        issuer TEXT NOT NULL,
        subject TEXT NOT NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        revoked_at TIMESTAMPTZ,
        UNIQUE (issuer, subject)
    );
  `);

  console.log("[Migration V2]: Successfully migrated database schema to V2!");
}

if (
  process.argv[1] &&
  (process.argv[1].endsWith("migrate_v2.ts") ||
    process.argv[1].endsWith("migrate_v2.js"))
) {
  runV2Migration()
    .then(() => process.exit(0))
    .catch((err) => {
      console.error("[Migration V2 Error]:", err);
      process.exit(1);
    });
}
