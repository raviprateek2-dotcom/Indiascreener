import { pool } from "./pool.js";

export async function runV3CaseStudiesMigration(): Promise<void> {
  console.log("[Migration V3]: Ensuring company_case_studies table exists...");
  await pool.query(`
    CREATE TABLE IF NOT EXISTS company_case_studies (
      id SERIAL PRIMARY KEY,
      company_id INT NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
      symbol VARCHAR(30) NOT NULL,
      archetype VARCHAR(40) NOT NULL CHECK (archetype IN ('NON_FINANCIAL_OPERATING', 'FINANCIAL_LENDER')),
      status VARCHAR(20) NOT NULL DEFAULT 'PUBLISHED' CHECK (status IN ('DRAFT', 'PUBLISHED')),
      as_of_date DATE NOT NULL,
      accounting_basis VARCHAR(20) NOT NULL CHECK (accounting_basis IN ('CONSOLIDATED', 'STANDALONE')),
      fiscal_basis VARCHAR(20) NOT NULL CHECK (fiscal_basis IN ('FY', 'TTM', 'QTR', 'MULTI_YEAR')),
      source VARCHAR(100) NOT NULL,
      content JSONB NOT NULL,
      generated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
      CONSTRAINT uq_company_case_study UNIQUE (company_id)
    );

    CREATE INDEX IF NOT EXISTS idx_case_studies_symbol ON company_case_studies(symbol);
    CREATE INDEX IF NOT EXISTS idx_case_studies_status ON company_case_studies(status, updated_at DESC);
  `);
  console.log("[Migration V3]: company_case_studies ready.");
}

if (
  import.meta.url === `file://${process.argv[1]}` ||
  process.argv[1]?.endsWith("migrate_v3_case_studies.ts")
) {
  runV3CaseStudiesMigration()
    .then(() => process.exit(0))
    .catch((err) => {
      console.error("[Migration V3] Failed:", err);
      process.exit(1);
    });
}
