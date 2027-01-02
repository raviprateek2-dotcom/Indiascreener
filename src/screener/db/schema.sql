-- Rhea Indian Equity Platform (Screener.in Benchmark)
-- Schema DDL with Arbitrary Precision NUMERIC types & Materialized Views

-- 1. Companies Master
CREATE TABLE IF NOT EXISTS companies (
    id SERIAL PRIMARY KEY,
    symbol VARCHAR(30) UNIQUE NOT NULL,
    name VARCHAR(255) NOT NULL,
    isin VARCHAR(20) UNIQUE NOT NULL,
    bse_code VARCHAR(20),
    nse_symbol VARCHAR(30),
    sector VARCHAR(100) NOT NULL,
    industry VARCHAR(100) NOT NULL,
    about TEXT,
    website VARCHAR(255),
    face_value NUMERIC(8, 2) NOT NULL DEFAULT 10.00,
    current_price NUMERIC(14, 2) NOT NULL,
    high_52w NUMERIC(14, 2) NOT NULL,
    low_52w NUMERIC(14, 2) NOT NULL,
    market_cap NUMERIC(18, 2) NOT NULL, -- in ₹ Crores
    shares_outstanding NUMERIC(23, 7) NOT NULL, -- in Crores; exact to one share
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_companies_symbol ON companies(symbol);
CREATE INDEX IF NOT EXISTS idx_companies_sector ON companies(sector);
CREATE INDEX IF NOT EXISTS idx_companies_industry ON companies(industry);
CREATE INDEX IF NOT EXISTS idx_companies_market_cap ON companies(market_cap);

-- 2. Financial Statements (10+ Year History: Annual & Quarterly, Consolidated & Standalone)
CREATE TABLE IF NOT EXISTS financial_statements (
    id SERIAL PRIMARY KEY,
    company_id INT NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
    statement_type VARCHAR(20) NOT NULL, -- 'quarterly' | 'annual'
    reporting_type VARCHAR(20) NOT NULL, -- 'consolidated' | 'standalone'
    fiscal_year INT NOT NULL,
    period_end DATE NOT NULL,
    period_name VARCHAR(30) NOT NULL, -- e.g. 'Mar 2024', 'Jun 2024'
    
    -- P&L / Operating Performance (in ₹ Crores)
    sales NUMERIC(18, 2) NOT NULL DEFAULT 0,
    expenses NUMERIC(18, 2) NOT NULL DEFAULT 0,
    material_cost NUMERIC(18, 2) DEFAULT 0,
    employee_cost NUMERIC(18, 2) DEFAULT 0,
    other_expenses NUMERIC(18, 2) DEFAULT 0,
    operating_profit NUMERIC(18, 2) NOT NULL DEFAULT 0,
    opm_percent NUMERIC(8, 2) NOT NULL DEFAULT 0,
    other_income NUMERIC(18, 2) DEFAULT 0,
    interest NUMERIC(18, 2) DEFAULT 0,
    depreciation NUMERIC(18, 2) DEFAULT 0,
    profit_before_tax NUMERIC(18, 2) NOT NULL DEFAULT 0,
    tax_amount NUMERIC(18, 2) DEFAULT 0,
    tax_percent NUMERIC(8, 2) DEFAULT 0,
    net_profit NUMERIC(18, 2) NOT NULL DEFAULT 0,
    eps NUMERIC(10, 2) NOT NULL DEFAULT 0,
    dividend_payout_percent NUMERIC(8, 2) DEFAULT 0,
    
    -- Balance Sheet (in ₹ Crores, primarily for annual)
    equity_capital NUMERIC(18, 2) DEFAULT 0,
    reserves NUMERIC(18, 2) DEFAULT 0,
    borrowings NUMERIC(18, 2) DEFAULT 0,
    other_liabilities NUMERIC(18, 2) DEFAULT 0,
    total_liabilities NUMERIC(18, 2) DEFAULT 0,
    fixed_assets NUMERIC(18, 2) DEFAULT 0,
    cwip NUMERIC(18, 2) DEFAULT 0,
    investments NUMERIC(18, 2) DEFAULT 0,
    other_assets NUMERIC(18, 2) DEFAULT 0,
    total_assets NUMERIC(18, 2) DEFAULT 0,
    
    -- Cash Flow (in ₹ Crores)
    cf_operating NUMERIC(18, 2) DEFAULT 0,
    cf_investing NUMERIC(18, 2) DEFAULT 0,
    cf_financing NUMERIC(18, 2) DEFAULT 0,
    cf_net NUMERIC(18, 2) DEFAULT 0,
    
    -- Provenance & Audit Metadata
    source VARCHAR(50) NOT NULL DEFAULT 'BSE_XBRL',
    ingested_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    is_restated BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    
    CONSTRAINT uq_company_period UNIQUE (company_id, statement_type, reporting_type, period_end)
);

CREATE INDEX IF NOT EXISTS idx_fin_company_period ON financial_statements(company_id, statement_type, period_end DESC);

-- 3. Corporate Actions (Stock Splits, Bonuses, Rights Issues, Dividends)
CREATE TABLE IF NOT EXISTS corporate_actions (
    id SERIAL PRIMARY KEY,
    company_id INT NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
    action_type VARCHAR(30) NOT NULL, -- 'SPLIT' | 'BONUS' | 'RIGHTS' | 'DIVIDEND'
    ex_date DATE NOT NULL,
    record_date DATE,
    ratio_numerator NUMERIC(10, 4) NOT NULL DEFAULT 1,
    ratio_denominator NUMERIC(10, 4) NOT NULL DEFAULT 1,
    adjustment_factor NUMERIC(12, 6) NOT NULL DEFAULT 1.000000,
    description TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_corp_actions_company ON corporate_actions(company_id, ex_date DESC);

-- 4. Shareholding Pattern
CREATE TABLE IF NOT EXISTS shareholding_patterns (
    id SERIAL PRIMARY KEY,
    company_id INT NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
    quarter_end DATE NOT NULL,
    quarter_name VARCHAR(30) NOT NULL,
    promoter_holding NUMERIC(8, 2) NOT NULL DEFAULT 0,
    promoter_pledged NUMERIC(8, 2) NOT NULL DEFAULT 0,
    fii_holding NUMERIC(8, 2) NOT NULL DEFAULT 0,
    dii_holding NUMERIC(8, 2) NOT NULL DEFAULT 0,
    government_holding NUMERIC(8, 2) NOT NULL DEFAULT 0,
    public_holding NUMERIC(8, 2) NOT NULL DEFAULT 0,
    num_shareholders INT NOT NULL DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_shareholding_quarter UNIQUE (company_id, quarter_end)
);

CREATE INDEX IF NOT EXISTS idx_shareholding_company ON shareholding_patterns(company_id, quarter_end DESC);

-- 5. Price History & Delivery Volumes
CREATE TABLE IF NOT EXISTS price_history (
    id SERIAL PRIMARY KEY,
    company_id INT NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
    date DATE NOT NULL,
    open NUMERIC(14, 2) NOT NULL,
    high NUMERIC(14, 2) NOT NULL,
    low NUMERIC(14, 2) NOT NULL,
    close NUMERIC(14, 2) NOT NULL,
    volume BIGINT NOT NULL DEFAULT 0,
    delivery_volume BIGINT DEFAULT 0,
    delivery_percentage NUMERIC(6, 2) DEFAULT 0,
    pe_ratio NUMERIC(8, 2),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_company_price_date UNIQUE (company_id, date)
);

CREATE INDEX IF NOT EXISTS idx_price_history_company_date ON price_history(company_id, date DESC);

-- 6. Documents & Filings Hub
CREATE TABLE IF NOT EXISTS documents_and_filings (
    id SERIAL PRIMARY KEY,
    company_id INT NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
    category VARCHAR(50) NOT NULL, -- 'ANNUAL_REPORT', 'INVESTOR_PRESENTATION', 'CONCALL_TRANSCRIPT', 'CREDIT_RATING', 'ANNOUNCEMENT'
    title VARCHAR(255) NOT NULL,
    date DATE NOT NULL,
    url TEXT NOT NULL,
    file_size_mb NUMERIC(6, 2) DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_docs_company_cat ON documents_and_filings(company_id, category, date DESC);

-- 6b. Dedicated Market & Company News (kept separate from statutory exchange filings)
CREATE TABLE IF NOT EXISTS market_news (
    id SERIAL PRIMARY KEY,
    company_id INT REFERENCES companies(id) ON DELETE CASCADE,
    symbol VARCHAR(24),
    category VARCHAR(40) NOT NULL DEFAULT 'MARKET', -- 'EARNINGS', 'CORPORATE_ACTION', 'MARKET'
    title VARCHAR(300) NOT NULL,
    source_name VARCHAR(80) NOT NULL DEFAULT 'INDIAN_API',
    published_at DATE NOT NULL,
    url TEXT NOT NULL UNIQUE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_market_news_date ON market_news(published_at DESC);
CREATE INDEX IF NOT EXISTS idx_market_news_symbol ON market_news(symbol, published_at DESC);

-- 6c. Research Articles & Daily Market-Mood Pulse
CREATE TABLE IF NOT EXISTS research_articles (
    id SERIAL PRIMARY KEY,
    slug VARCHAR(140) UNIQUE NOT NULL,
    title VARCHAR(255) NOT NULL,
    category VARCHAR(60) NOT NULL,
    mood VARCHAR(40),
    read_time VARCHAR(30) NOT NULL DEFAULT '5 min read',
    published_at DATE NOT NULL,
    summary TEXT NOT NULL,
    key_takeaways JSONB NOT NULL DEFAULT '[]'::jsonb,
    sections JSONB NOT NULL DEFAULT '[]'::jsonb,
    chart_data JSONB,
    cta_links JSONB NOT NULL DEFAULT '[]'::jsonb,
    is_daily_mood BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_research_articles_pub ON research_articles(published_at DESC, id DESC);

-- 8. Users & RBAC
CREATE TABLE IF NOT EXISTS users (
    id SERIAL PRIMARY KEY,
    email VARCHAR(255) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    tier VARCHAR(20) NOT NULL DEFAULT 'FREE', -- 'FREE' | 'PREMIUM'
    full_name VARCHAR(255),
    email_verified_at TIMESTAMPTZ,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 6d. Moderated Community Discussion Forum
CREATE TABLE IF NOT EXISTS forum_threads (
    id SERIAL PRIMARY KEY,
    author_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    symbol VARCHAR(24),
    sector VARCHAR(80),
    category VARCHAR(30) NOT NULL DEFAULT 'THESIS', -- 'THESIS', 'EARNINGS', 'VALUATION', 'QUESTION'
    title VARCHAR(200) NOT NULL,
    body TEXT NOT NULL,
    upvotes INT NOT NULL DEFAULT 0,
    reply_count INT NOT NULL DEFAULT 0,
    is_pinned BOOLEAN NOT NULL DEFAULT FALSE,
    is_hidden BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_forum_threads_created ON forum_threads(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_forum_threads_symbol ON forum_threads(symbol, created_at DESC);

CREATE TABLE IF NOT EXISTS forum_replies (
    id SERIAL PRIMARY KEY,
    thread_id INT NOT NULL REFERENCES forum_threads(id) ON DELETE CASCADE,
    author_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    body TEXT NOT NULL,
    upvotes INT NOT NULL DEFAULT 0,
    is_hidden BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS forum_votes (
    id SERIAL PRIMARY KEY,
    user_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    thread_id INT NOT NULL REFERENCES forum_threads(id) ON DELETE CASCADE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(user_id, thread_id)
);

CREATE TABLE IF NOT EXISTS forum_reports (
    id SERIAL PRIMARY KEY,
    user_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    thread_id INT NOT NULL REFERENCES forum_threads(id) ON DELETE CASCADE,
    reason VARCHAR(200) NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(user_id, thread_id)
);

-- 7. Insider Trades (SEBI SAST / PIT Disclosures)
CREATE TABLE IF NOT EXISTS insider_trades (
    id SERIAL PRIMARY KEY,
    company_id INT NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
    person_name VARCHAR(255) NOT NULL,
    category VARCHAR(100) NOT NULL, -- 'Promoter', 'Director', 'KMP'
    transaction_type VARCHAR(50) NOT NULL, -- 'Market Purchase', 'Market Sale'
    num_shares BIGINT NOT NULL,
    value_cr NUMERIC(12, 2) NOT NULL,
    date DATE NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_insider_trades_company ON insider_trades(company_id, date DESC);

-- 9. Watchlists & Watchlist Items
CREATE TABLE IF NOT EXISTS watchlists (
    id SERIAL PRIMARY KEY,
    user_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    name VARCHAR(100) NOT NULL DEFAULT 'My Watchlist',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS watchlist_items (
    id SERIAL PRIMARY KEY,
    watchlist_id INT NOT NULL REFERENCES watchlists(id) ON DELETE CASCADE,
    company_id INT NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
    added_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    notes TEXT,
    CONSTRAINT uq_watchlist_company UNIQUE (watchlist_id, company_id)
);

-- 10. Saved Screens & Screen Alerts
CREATE TABLE IF NOT EXISTS saved_screens (
    id SERIAL PRIMARY KEY,
    user_id INT REFERENCES users(id) ON DELETE CASCADE,
    name VARCHAR(255) NOT NULL,
    description TEXT,
    formula TEXT NOT NULL,
    columns JSONB DEFAULT '[]'::jsonb,
    is_prebuilt BOOLEAN NOT NULL DEFAULT FALSE,
    alerts_enabled BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS screen_alerts (
    id SERIAL PRIMARY KEY,
    saved_screen_id INT NOT NULL REFERENCES saved_screens(id) ON DELETE CASCADE,
    user_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    company_id INT NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
    alert_type VARCHAR(50) NOT NULL, -- 'NEW_ENTRY' | 'EXIT'
    triggered_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    details JSONB DEFAULT '{}'::jsonb
);

-- 11. Immutable Audit Log (Compliance & Security)
CREATE TABLE IF NOT EXISTS audit_logs (
    id SERIAL PRIMARY KEY,
    user_id INT,
    action VARCHAR(100) NOT NULL,
    resource_type VARCHAR(100) NOT NULL,
    resource_id VARCHAR(100),
    ip_address VARCHAR(50),
    metadata JSONB DEFAULT '{}'::jsonb,
    timestamp TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_audit_logs_action ON audit_logs(action, timestamp DESC);

-- 12. Materialized View for High-Performance Formula Screener (Pre-computed TTM Metrics & Ratios)
CREATE MATERIALIZED VIEW IF NOT EXISTS mv_company_ttm_ratios AS
WITH latest_annual AS (
    SELECT DISTINCT ON (company_id)
        company_id,
        sales AS annual_sales,
        operating_profit AS annual_op,
        net_profit AS annual_np,
        equity_capital,
        reserves,
        (equity_capital + reserves) AS net_worth,
        borrowings AS total_debt,
        (equity_capital + reserves + borrowings) AS capital_employed,
        (operating_profit - depreciation) AS ebit,
        eps AS annual_eps,
        dividend_payout_percent,
        period_end AS annual_period_end
    FROM financial_statements
    WHERE statement_type = 'annual' AND reporting_type = 'consolidated'
    ORDER BY company_id, period_end DESC
),
annual_3yr_ago AS (
    SELECT DISTINCT ON (company_id)
        company_id,
        sales AS sales_3yr,
        net_profit AS np_3yr
    FROM financial_statements
    WHERE statement_type = 'annual' AND reporting_type = 'consolidated'
      AND period_end <= (CURRENT_DATE - INTERVAL '3 years')
    ORDER BY company_id, period_end DESC
),
annual_5yr_ago AS (
    SELECT DISTINCT ON (company_id)
        company_id,
        sales AS sales_5yr,
        net_profit AS np_5yr
    FROM financial_statements
    WHERE statement_type = 'annual' AND reporting_type = 'consolidated'
      AND period_end <= (CURRENT_DATE - INTERVAL '5 years')
    ORDER BY company_id, period_end DESC
),
quarter_totals AS (
    SELECT
        company_id,
        CASE WHEN COUNT(sales) = 4 THEN SUM(sales) END AS ttm_sales,
        CASE WHEN COUNT(operating_profit) = 4 THEN SUM(operating_profit) END AS ttm_op,
        CASE WHEN COUNT(net_profit) = 4 THEN SUM(net_profit) END AS ttm_np,
        CASE WHEN COUNT(eps) = 4 THEN SUM(eps) END AS ttm_eps,
        CASE WHEN COUNT(interest) = 4 THEN SUM(interest) END AS ttm_interest,
        COUNT(*) AS qtr_count,
        COUNT(*) FILTER (WHERE next_older_gap BETWEEN 75 AND 110 AND rn < 4) AS consecutive_gaps,
        MIN(period_end) AS min_qtr_end,
        MAX(period_end) AS max_qtr_end
    FROM (
        SELECT company_id, sales, operating_profit, net_profit, eps, interest, period_end,
               ROW_NUMBER() OVER (PARTITION BY company_id ORDER BY period_end DESC) as rn,
               period_end - LEAD(period_end) OVER (PARTITION BY company_id ORDER BY period_end DESC) AS next_older_gap
        FROM financial_statements
        WHERE statement_type = 'quarterly' AND reporting_type = 'consolidated'
    ) q
    WHERE q.rn <= 4
    GROUP BY company_id
),
ttm_quarters AS (
    -- All three adjacent quarter gaps must be plausible; span alone is insufficient.
    SELECT * FROM quarter_totals
    WHERE qtr_count = 4 AND consecutive_gaps = 3
      AND (max_qtr_end - min_qtr_end) BETWEEN 250 AND 300
)
SELECT
    c.id AS company_id,
    c.symbol,
    c.name,
    c.sector,
    c.industry,
    c.current_price,
    c.market_cap,
    c.high_52w,
    c.low_52w,
    c.face_value,
    -- Valuation Ratios (require 4 consecutive quarters spanning 250-300 days; F04)
    CASE
        WHEN tq.ttm_eps > 0 AND c.current_price > 0 THEN ROUND((c.current_price / tq.ttm_eps)::numeric, 2)
        ELSE NULL
    END AS pe_ratio,

    CASE
        WHEN COALESCE(la.net_worth, 0) > 0 AND c.shares_outstanding > 0 THEN
            ROUND((c.current_price / (la.net_worth / c.shares_outstanding))::numeric, 2)
        ELSE NULL
    END AS price_to_book,

    CASE
        WHEN COALESCE(la.net_worth, 0) > 0 AND c.shares_outstanding > 0 THEN
            ROUND((la.net_worth / c.shares_outstanding)::numeric, 2)
        ELSE 0.00
    END AS book_value,

    -- Profitability Ratios
    -- ROCE: EBIT / Capital Employed * 100
    CASE
        WHEN COALESCE(la.capital_employed, 0) > 0 THEN
            ROUND(((la.ebit / la.capital_employed) * 100)::numeric, 2)
        ELSE NULL
    END AS roce,

    -- ROE: Net Profit / Net Worth * 100 (handles negative equity safely)
    CASE
        WHEN COALESCE(la.net_worth, 0) > 0 THEN
            ROUND(((
              CASE WHEN tq.company_id IS NOT NULL
                   THEN tq.ttm_np ELSE la.annual_np END
              / la.net_worth) * 100)::numeric, 2)
        ELSE NULL
    END AS roe,

    -- Operating Margin % (NULL when sales <= 0 or missing; F56)
    CASE
        WHEN COALESCE(
          CASE WHEN tq.company_id IS NOT NULL
               THEN tq.ttm_sales ELSE la.annual_sales END, 0
        ) > 0 THEN
            ROUND(((
              CASE WHEN tq.company_id IS NOT NULL
                   THEN tq.ttm_op ELSE la.annual_op END
              / CASE WHEN tq.company_id IS NOT NULL
                     THEN tq.ttm_sales ELSE la.annual_sales END
            ) * 100)::numeric, 2)
        ELSE NULL
    END AS opm_percent,

    -- Leverage
    CASE
        WHEN COALESCE(la.net_worth, 0) > 0 THEN
            ROUND((la.total_debt / la.net_worth)::numeric, 2)
        ELSE NULL
    END AS debt_to_equity,

    COALESCE(la.total_debt, 0) AS total_debt,

    -- Interest Coverage
    CASE
        WHEN COALESCE(tq.ttm_interest, 0) > 0 THEN
            ROUND((la.ebit / tq.ttm_interest)::numeric, 2)
        ELSE 99.99
    END AS interest_coverage,

    -- Absolute Fundamentals
    tq.ttm_sales AS ttm_sales,
    tq.ttm_np AS ttm_net_profit,
    tq.ttm_eps AS ttm_eps,

    -- Growth CAGRs
    CASE
        WHEN COALESCE(a3.sales_3yr, 0) > 0 AND COALESCE(la.annual_sales, 0) > 0 THEN
            ROUND((((POWER((la.annual_sales / a3.sales_3yr)::float, (1.0/3.0)) - 1.0) * 100))::numeric, 2)
        ELSE 0.00
    END AS sales_growth_3yr,

    CASE
        WHEN COALESCE(a5.sales_5yr, 0) > 0 AND COALESCE(la.annual_sales, 0) > 0 THEN
            ROUND((((POWER((la.annual_sales / a5.sales_5yr)::float, (1.0/5.0)) - 1.0) * 100))::numeric, 2)
        ELSE 0.00
    END AS sales_growth_5yr,

    CASE
        WHEN COALESCE(a3.np_3yr, 0) > 0 AND COALESCE(la.annual_np, 0) > 0 THEN
            ROUND((((POWER((la.annual_np / a3.np_3yr)::float, (1.0/3.0)) - 1.0) * 100))::numeric, 2)
        ELSE 0.00
    END AS profit_growth_3yr,

    CASE
        WHEN COALESCE(a5.np_5yr, 0) > 0 AND COALESCE(la.annual_np, 0) > 0 THEN
            ROUND((((POWER((la.annual_np / a5.np_5yr)::float, (1.0/5.0)) - 1.0) * 100))::numeric, 2)
        ELSE 0.00
    END AS profit_growth_5yr,

    -- Dividend Yield %
    CASE
        WHEN COALESCE(la.dividend_payout_percent, 0) > 0 AND COALESCE(la.annual_eps, tq.ttm_eps, 0) > 0 AND COALESCE(c.current_price, 0) > 0 THEN
            LEAST(25.00, ROUND((((COALESCE(la.annual_eps, tq.ttm_eps) * la.dividend_payout_percent / 100.0) / c.current_price) * 100)::numeric, 2))
        WHEN la.dividend_payout_percent = 0 THEN 0.00
        ELSE NULL
    END AS dividend_yield,

    -- EV / EBITDA
    ROUND(((c.market_cap + COALESCE(la.total_debt, 0)) / GREATEST(COALESCE(tq.ttm_op, la.annual_op, 1), 1))::numeric, 2) AS ev_to_ebitda,

    -- PEG Ratio
    CASE
        WHEN COALESCE(a3.np_3yr, 0) > 0 AND COALESCE(la.annual_np, 0) > 0 AND (POWER((la.annual_np / a3.np_3yr)::float, (1.0/3.0)) - 1.0) > 0.01 AND COALESCE(tq.ttm_eps, 0) > 0 THEN
            ROUND(((c.current_price / tq.ttm_eps) / (((POWER((la.annual_np / a3.np_3yr)::float, (1.0/3.0)) - 1.0) * 100)))::numeric, 2)
        ELSE NULL
    END AS peg_ratio,

    CURRENT_TIMESTAMP AS refreshed_at,
    'consolidated'::text AS reporting_basis,
    CASE WHEN la.net_worth > 0 AND tq.company_id IS NOT NULL AND tq.ttm_np IS NOT NULL THEN 'TTM'
         WHEN la.net_worth > 0 AND tq.company_id IS NULL AND la.annual_np IS NOT NULL THEN 'ANNUAL'
         ELSE NULL END::text AS roe_profit_basis,
    CASE WHEN la.net_worth > 0 AND tq.company_id IS NOT NULL AND tq.ttm_np IS NOT NULL THEN tq.max_qtr_end
         WHEN la.net_worth > 0 AND tq.company_id IS NULL AND la.annual_np IS NOT NULL THEN la.annual_period_end
         ELSE NULL END::text AS roe_profit_period_end,
    CASE WHEN la.net_worth > 0 AND (CASE WHEN tq.company_id IS NOT NULL THEN tq.ttm_np ELSE la.annual_np END) IS NOT NULL
         THEN la.annual_period_end ELSE NULL END::text AS roe_equity_period_end

FROM companies c
LEFT JOIN latest_annual la ON la.company_id = c.id
LEFT JOIN annual_3yr_ago a3 ON a3.company_id = c.id
LEFT JOIN annual_5yr_ago a5 ON a5.company_id = c.id
LEFT JOIN ttm_quarters tq ON tq.company_id = c.id;

-- Materialized View Index for Fast Concurrency & Screener Execution
CREATE UNIQUE INDEX IF NOT EXISTS idx_mv_company_ttm_id ON mv_company_ttm_ratios(company_id);
CREATE INDEX IF NOT EXISTS idx_mv_company_ttm_symbol ON mv_company_ttm_ratios(symbol);
CREATE INDEX IF NOT EXISTS idx_mv_company_ttm_pe ON mv_company_ttm_ratios(pe_ratio);
CREATE INDEX IF NOT EXISTS idx_mv_company_ttm_roce ON mv_company_ttm_ratios(roce);
CREATE INDEX IF NOT EXISTS idx_mv_company_ttm_roe ON mv_company_ttm_ratios(roe);
CREATE INDEX IF NOT EXISTS idx_mv_company_ttm_mcap ON mv_company_ttm_ratios(market_cap);
CREATE INDEX IF NOT EXISTS idx_mv_company_ttm_de ON mv_company_ttm_ratios(debt_to_equity);
CREATE INDEX IF NOT EXISTS idx_mv_company_ttm_sg5 ON mv_company_ttm_ratios(sales_growth_5yr);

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

-- Historical Share-Count Ledger (F53)
CREATE TABLE IF NOT EXISTS company_share_history (
  company_id INT NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  as_of_date DATE NOT NULL,
  shares_outstanding NUMERIC(23, 7) NOT NULL, -- in Crores; exact to one share
  source VARCHAR(80) NOT NULL,
  source_url TEXT,
  source_sha256 CHAR(64),
  filing_reference TEXT,
  reviewed_by TEXT,
  reviewed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (company_id, as_of_date)
);
