import { pool } from "../db/pool.js";
import { runV3CaseStudiesMigration } from "../db/migrate_v3_case_studies.js";
import { CaseStudyService } from "../analytics/caseStudyService.js";

export interface BatchOptions {
  symbol?: string;
  limit?: number;
  staleOnly?: boolean;
}

export function parseBatchArgs(argv: readonly string[]): BatchOptions {
  const opts: BatchOptions = {};
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === "--symbol" && argv[i + 1]) {
      opts.symbol = argv[++i]!.trim().toUpperCase();
    } else if (arg === "--limit" && argv[i + 1]) {
      const n = Number(argv[++i]);
      if (Number.isFinite(n) && n > 0) opts.limit = Math.floor(n);
    } else if (arg === "--stale-only") {
      opts.staleOnly = true;
    }
  }
  return opts;
}

export async function runCaseStudyBatch(opts: BatchOptions) {
  await runV3CaseStudiesMigration();

  if (opts.symbol) {
    const record = await CaseStudyService.buildAndPublishFromDb(opts.symbol);
    return {
      processed: 1,
      succeeded: 1,
      skipped: 0,
      failed: 0,
      symbols: [record.symbol],
    };
  }

  const limit = opts.limit ?? 50;
  const sql = opts.staleOnly
    ? `SELECT c.symbol
       FROM companies c
       LEFT JOIN company_case_studies cs ON cs.company_id = c.id
       WHERE EXISTS (SELECT 1 FROM financial_statements fs WHERE fs.company_id = c.id AND LOWER(fs.statement_type) = 'annual')
         AND (
           cs.id IS NULL
           OR cs.as_of_date < (
             SELECT MAX(fs2.period_end) FROM financial_statements fs2 WHERE fs2.company_id = c.id AND LOWER(fs2.statement_type) = 'annual'
           )
         )
       ORDER BY c.market_cap DESC NULLS LAST
       LIMIT $1`
    : `SELECT c.symbol
       FROM companies c
       WHERE EXISTS (SELECT 1 FROM financial_statements fs WHERE fs.company_id = c.id AND LOWER(fs.statement_type) = 'annual')
       ORDER BY c.market_cap DESC NULLS LAST
       LIMIT $1`;

  const res = await pool.query<{ symbol: string }>(sql, [limit]);
  let succeeded = 0;
  let failed = 0;
  const symbols: string[] = [];

  for (const row of res.rows) {
    try {
      await CaseStudyService.buildAndPublishFromDb(row.symbol);
      succeeded++;
      symbols.push(row.symbol);
    } catch (err) {
      failed++;
      console.error(
        `[CaseStudyBatch] Failed ${row.symbol}:`,
        err instanceof Error ? err.message : err,
      );
    }
  }

  return {
    processed: res.rows.length,
    succeeded,
    skipped: 0,
    failed,
    symbols,
  };
}

if (
  import.meta.url === `file://${process.argv[1]}` ||
  process.argv[1]?.endsWith("caseStudyBatch.ts")
) {
  const opts = parseBatchArgs(process.argv.slice(2));
  runCaseStudyBatch(opts)
    .then((summary) => {
      console.log(JSON.stringify(summary));
      process.exit(summary.failed > 0 ? 1 : 0);
    })
    .catch((err) => {
      console.error("[CaseStudyBatch] Fatal error:", err);
      process.exit(1);
    });
}
