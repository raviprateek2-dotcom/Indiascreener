CREATE TABLE IF NOT EXISTS financial_cash_flow_periods (
    company_id INT NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
    reporting_type VARCHAR(20) NOT NULL CHECK (reporting_type IN ('standalone', 'consolidated')),
    reporting_standard VARCHAR(20) NOT NULL,
    period_start DATE NOT NULL,
    period_end DATE NOT NULL CHECK (period_end > period_start),
    cf_operating NUMERIC(18, 2),
    cf_investing NUMERIC(18, 2),
    cf_financing NUMERIC(18, 2),
    cf_net NUMERIC(18, 2),
    source_url TEXT NOT NULL CHECK (source_url ~ '^https://[^[:space:]]+$'),
    PRIMARY KEY (company_id, reporting_type, reporting_standard, period_end, period_start),
    CHECK (num_nonnulls(cf_operating, cf_investing, cf_financing, cf_net) > 0)
);
