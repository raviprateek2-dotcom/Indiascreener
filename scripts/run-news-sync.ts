import { syncDailyMarketNews } from "../src/screener/ingestion/newsSync.js";
import { pool } from "../src/screener/db/pool.js";

async function main() {
  await pool.query(
    `UPDATE companies SET website = 'https://bankofindia.co.in' WHERE symbol = 'BANKINDIA'`,
  );
  const r = await syncDailyMarketNews();
  const latest = await pool.query(
    `SELECT COUNT(*)::int AS total, MAX(published_at) AS latest FROM market_news`,
  );
  console.log("NEWS SYNC:", r, "MARKET_NEWS:", latest.rows[0]);
  await pool.end();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
