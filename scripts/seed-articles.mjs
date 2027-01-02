import { createRequire } from "node:module";
import path from "node:path";

const require = createRequire(path.resolve("package.json"));
require("dotenv").config();
require("dotenv").config({ path: ".env.local", override: true });
const pg = require("pg");

const { RESEARCH_ARTICLES } =
  await import("../apps/web/src/content/articles.ts");
const { generateDailyMarketMoodArticle } =
  await import("../api/schedules/daily-article.ts");

const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });

let count = 0;
for (const a of RESEARCH_ARTICLES) {
  await pool.query(
    `INSERT INTO research_articles (slug, title, category, mood, read_time, published_at, summary, key_takeaways, sections, chart_data, cta_links, is_daily_mood)
     VALUES ($1, $2, $3, $4, $5, $6::date, $7, $8::jsonb, $9::jsonb, $10::jsonb, $11::jsonb, $12)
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
  count++;
}

const moodOut = await generateDailyMarketMoodArticle();
console.log(
  `Seeded ${count} research articles + generated daily mood article: ${moodOut.slug} (${moodOut.mood})`,
);
await pool.end();
