import { RESEARCH_ARTICLES } from "../apps/web/src/content/articles.js";
import { Pool } from "pg";

async function main() {
  const pool = new Pool({
    connectionString: process.env.DATABASE_URL,
    ssl: { rejectUnauthorized: false },
  });
  for (const a of RESEARCH_ARTICLES) {
    await pool.query(
      `INSERT INTO research_articles (slug, title, category, mood, read_time, published_at, summary, key_takeaways, sections, chart_data, cta_links, is_daily_mood)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)
       ON CONFLICT (slug) DO UPDATE SET
         title = EXCLUDED.title,
         category = EXCLUDED.category,
         summary = EXCLUDED.summary,
         key_takeaways = EXCLUDED.key_takeaways,
         sections = EXCLUDED.sections,
         chart_data = EXCLUDED.chart_data,
         cta_links = EXCLUDED.cta_links`,
      [
        a.slug,
        a.title,
        a.category,
        a.mood || null,
        a.readTime,
        a.publishedAt,
        a.summary,
        JSON.stringify(a.keyTakeaways),
        JSON.stringify(a.sections),
        a.chartData ? JSON.stringify(a.chartData) : null,
        JSON.stringify(a.ctaLinks),
        Boolean(a.isDailyMood),
      ],
    );
  }
  console.log(
    "Synced",
    RESEARCH_ARTICLES.length,
    "articles into research_articles!",
  );
  await pool.end();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
