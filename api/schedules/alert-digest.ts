import { handleSchedule } from '@vercel/schedules';
import { pool } from '../../src/screener/db/pool.js';
import { compileFormulaToSQL } from '../../src/screener/formula/compiler.js';

export const POST = handleSchedule(async (metadata) => {
  console.log(
    `[Vercel Schedule] ${metadata.name} run ${metadata.executionId} scheduledAt=${metadata.scheduledAt.toISOString()}`,
  );

  const screensRes = await pool.query<{
    id: number;
    user_id: number | null;
    name: string;
    formula: string;
  }>(
    `SELECT id, user_id, name, formula
     FROM saved_screens
     WHERE alerts_enabled = TRUE
     ORDER BY id ASC
     LIMIT 50`,
  );

  let evaluated = 0;
  let totalMatches = 0;
  for (const screen of screensRes.rows) {
    try {
      const compiled = compileFormulaToSQL(screen.formula, {
        limit: 10,
        offset: 0,
        sortBy: 'market_cap',
        sortOrder: 'DESC',
      });
      const countRes = await pool.query<{ total: string }>(
        compiled.countSql,
        compiled.params.slice(0, -2),
      );
      const count = parseInt(countRes.rows[0]?.total || '0', 10);
      totalMatches += count;
      evaluated++;
      console.log(
        `[Alert Digest] screenId=${screen.id} userId=${screen.user_id ?? 'system'} name="${screen.name}" matches=${count}`,
      );
    } catch (err) {
      console.warn(`[Alert Digest] Failed evaluating screenId=${screen.id}:`, err);
    }
  }

  console.log(
    `[Vercel Schedule] Alert digest complete: evaluated=${evaluated}/${screensRes.rows.length}, totalMatches=${totalMatches}`,
  );
});
