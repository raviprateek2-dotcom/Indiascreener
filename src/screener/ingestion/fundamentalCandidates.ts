import { pool } from "../db/pool.js";

/**
 * A price update is not a fundamentals refresh. Use statement timestamps
 * and separate durable attempt evidence, with oldest/unattempted issuers
 * first so unavailable or protected source rows cannot monopolize each batch.
 */
export async function selectFundamentalCandidates(limit = 20) {
  if (!Number.isSafeInteger(limit) || limit < 1 || limit > 100)
    throw new Error("Invalid fundamentals batch limit");
  const { rows } = await pool.query<{ id: number; symbol: string }>(
    `WITH attempts AS (
       SELECT metadata->>'companyId' AS company_id, max(created_at) AS last_attempt
       FROM ingestion_runs
       WHERE stage = 'FUNDAMENTALS_COMPANY' AND source = 'INDIAN_API'
       GROUP BY metadata->>'companyId'
     ), statements AS (
       SELECT company_id, max(updated_at) AS last_statement_update
       FROM financial_statements GROUP BY company_id
     )
     SELECT c.id, c.symbol
     FROM companies c
     LEFT JOIN statements s ON s.company_id = c.id
     LEFT JOIN attempts a ON a.company_id = c.id::text
     WHERE (s.last_statement_update IS NULL OR s.last_statement_update < NOW() - INTERVAL '6 days')
       AND (a.last_attempt IS NULL OR a.last_attempt < NOW() - INTERVAL '6 days')
     ORDER BY a.last_attempt ASC NULLS FIRST, s.last_statement_update ASC NULLS FIRST,
              c.market_cap DESC NULLS LAST, c.id
     LIMIT $1`,
    [limit],
  );
  return rows;
}

export async function recordFundamentalAttempt(input: {
  companyId: number;
  executionId: string;
  statementsWritten: number;
  ratingsWritten: number;
  status: "SUCCESS" | "PARTIAL" | "FAILED";
  failureReason?: string;
}) {
  await pool.query(
    `INSERT INTO ingestion_runs (run_date, stage, status, source, row_count, metadata)
      VALUES ((CURRENT_TIMESTAMP AT TIME ZONE 'Asia/Kolkata')::date,
              'FUNDAMENTALS_COMPANY', $1, 'INDIAN_API', $2, $3::jsonb)`,
    [input.status, input.statementsWritten, JSON.stringify(input)],
  );
}
