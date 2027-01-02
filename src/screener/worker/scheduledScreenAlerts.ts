import { createHash } from "node:crypto";
import { pool } from "../db/pool.js";
import { compileFormulaToSQL } from "../formula/compiler.js";
import { remainingNetworkBudgetMs } from "../ingestion/boundedFetch.js";

/**
 * Scheduled market ingestion must await a durable alert job, not start an
 * in-memory task that may be frozen after the serverless response. The job
 * row and all alert writes commit together; an exact occurrence replays
 * only after rollback/failure, never after a committed completion.
 */
export async function runScheduledScreenAlerts(
  executionId: string,
): Promise<void> {
  if (!executionId.trim())
    throw new Error("Scheduled alert worker requires an execution identity");
  const id =
    "schedule_alerts_" + createHash("sha256").update(executionId).digest("hex");
  await pool.query(
    `INSERT INTO background_jobs (id,type,payload,attempts,max_attempts,status,created_at,updated_at)
     VALUES ($1,'EVALUATE_SCREEN_ALERTS',$2::jsonb,0,3,'PENDING',$3,$3)
     ON CONFLICT (id) DO NOTHING`,
    [id, JSON.stringify({ executionId }), Date.now()],
  );
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await client.query("SET LOCAL lock_timeout = '2s'");
    await client.query("SET LOCAL statement_timeout = '10s'");
    const job = (
      await client.query<{ status: string; attempts: number }>(
        "SELECT status,attempts FROM background_jobs WHERE id=$1 AND type='EVALUATE_SCREEN_ALERTS' FOR UPDATE",
        [id],
      )
    ).rows[0];
    if (!job) throw new Error("Scheduled alert job is missing");
    if (job.status === "COMPLETED") {
      await client.query("COMMIT");
      return;
    }
    if (job.attempts >= 3)
      throw new Error("Scheduled alert job retry budget exhausted");
    const screens = await client.query<{
      id: number;
      user_id: number;
      formula: string;
    }>(
      "SELECT id,user_id,formula FROM saved_screens WHERE alerts_enabled=TRUE ORDER BY id",
    );
    let inserted = 0;
    for (const screen of screens.rows) {
      // Leave time for final bookkeeping and fail atomically rather than
      // returning completion for an unfinished screen set.
      if (remainingNetworkBudgetMs() < 15_000)
        throw new Error("Scheduled alert worker deadline");
      const compiled = compileFormulaToSQL(screen.formula, { limit: 50 });
      const result = await client.query<{
        company_id: number;
        symbol: string;
        current_price: string;
        roe: string | null;
        roe_profit_basis: string | null;
        roe_profit_period_end: string | null;
        roe_equity_period_end: string | null;
      }>(compiled.sql, compiled.params);
      for (const row of result.rows) {
        await client.query(
          `INSERT INTO screen_alerts (saved_screen_id,user_id,company_id,alert_type,details)
           VALUES ($1,$2,$3,'NEW_ENTRY',$4::jsonb)`,
          [
            screen.id,
            screen.user_id,
            row.company_id,
            JSON.stringify({
              symbol: row.symbol,
              price: row.current_price,
              roe: row.roe,
              roeProfitBasis: row.roe_profit_basis,
              roeProfitPeriodEnd: row.roe_profit_period_end,
              roeEquityPeriodEnd: row.roe_equity_period_end,
              scheduledExecutionId: executionId,
            }),
          ],
        );
        inserted++;
      }
    }
    const finished = await client.query(
      `UPDATE background_jobs SET status='COMPLETED',attempts=attempts+1,error=NULL,
       payload=payload || $2::jsonb,updated_at=$3 WHERE id=$1`,
      [
        id,
        JSON.stringify({
          evaluatedScreens: screens.rowCount,
          insertedAlerts: inserted,
        }),
        Date.now(),
      ],
    );
    if (finished.rowCount !== 1)
      throw new Error("Scheduled alert completion not recorded");
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK").catch(() => undefined);
    // Do not overwrite a successful concurrent replay. The error message is
    // deliberately generic: formulas/user data must not enter operator logs.
    await client.query(
      `UPDATE background_jobs
       SET status=CASE WHEN attempts+1>=max_attempts THEN 'DLQ' ELSE 'FAILED' END,
           attempts=attempts+1,error='Scheduled alert evaluation did not complete',updated_at=$2
       WHERE id=$1 AND status<>'COMPLETED' AND attempts<max_attempts`,
      [id, Date.now()],
    );
    throw error;
  } finally {
    client.release();
  }
}
