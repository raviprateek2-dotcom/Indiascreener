import { handleSchedule } from "@vercel/schedules";
import { pool } from "../../src/screener/db/pool.js";
import { trackScheduledJob } from "../../src/screener/analytics/scheduledJob.js";

export async function generateDailyMarketMoodArticle(): Promise<{
  slug: string;
  mood: string;
}> {
  const [statsRes, sectorsRes] = await Promise.all([
    pool.query<{
      total_cos: number;
      positive_pe_cos: number;
      high_roe_cos: number;
      value_pe_cos: number;
      low_debt_cos: number;
      latest_date: string | null;
    }>(`
      SELECT
        COUNT(*)::int AS total_cos,
        COUNT(*) FILTER (WHERE pe_ratio > 0)::int AS positive_pe_cos,
        COUNT(*) FILTER (WHERE roe >= 15)::int AS high_roe_cos,
        COUNT(*) FILTER (WHERE pe_ratio > 0 AND pe_ratio <= 20)::int AS value_pe_cos,
        COUNT(*) FILTER (WHERE debt_to_equity IS NOT NULL AND debt_to_equity < 0.5)::int AS low_debt_cos,
        MAX(refreshed_at AT TIME ZONE 'Asia/Kolkata')::date::text AS latest_date
      FROM mv_company_ttm_ratios
      WHERE market_cap > 0
    `),
    pool.query<{
      sector: string;
      company_count: number;
      median_pe: string | null;
      median_roe: string | null;
    }>(`
      SELECT
        sector,
        COUNT(*)::int AS company_count,
        ROUND((PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY pe_ratio) FILTER (WHERE pe_ratio > 0 AND pe_ratio <= 250))::numeric, 2)::text AS median_pe,
        ROUND((PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY roe) FILTER (WHERE roe BETWEEN -100 AND 150))::numeric, 2)::text AS median_roe
      FROM mv_company_ttm_ratios
      WHERE market_cap > 0 AND sector IS NOT NULL AND sector <> 'Diversified & Services'
      GROUP BY sector
      ORDER BY SUM(market_cap) DESC NULLS LAST
      LIMIT 6
    `),
  ]);

  const st = statsRes.rows[0];
  if (
    !st ||
    st.total_cos <= 0 ||
    st.positive_pe_cos <= 0 ||
    !st.latest_date ||
    !/^\d{4}-\d{2}-\d{2}$/.test(st.latest_date)
  ) {
    throw new Error(
      "Daily market article requires a nonempty dated ratio snapshot with positive P/E observations",
    );
  }
  const dateStr = st.latest_date;
  const slug = `market-mood-${dateStr}`;

  const valueRatio = st.value_pe_cos / st.positive_pe_cos;
  const mood =
    valueRatio >= 0.35
      ? "Value-Rich / Constructive"
      : valueRatio >= 0.22
        ? "Balanced / Selective"
        : "Premium Valuation / Cautious";

  const topSectors = sectorsRes.rows;
  const sectorsWithRoe = topSectors.filter(
    (s) => s.median_roe !== null && Number.isFinite(Number(s.median_roe)),
  );
  const topByRoe = [...sectorsWithRoe].sort(
    (a, b) => Number(b.median_roe) - Number(a.median_roe),
  )[0];
  const sectorObservation = topByRoe
    ? `${topByRoe.sector} has the highest observed median ROE among the ${sectorsWithRoe.length} covered major sectors (${topByRoe.median_roe}%).`
    : "No major-sector median ROE is available in this snapshot.";

  const title = `Daily Market Mood (${dateStr}): ${mood} — Breadth & Sector Valuation Pulse`;
  const summary = `Source: Indiscreener TTM ratio view, refreshed on ${dateStr} (IST; not a common price or filing observation date). Of ${st.total_cos.toLocaleString("en-IN")} tracked market-cap-positive rows, ${st.high_roe_cos} have ROE ≥15% and ${st.value_pe_cos} of ${st.positive_pe_cos} positive P/E observations are ≤20x. ${sectorObservation}`;

  const keyTakeaways = [
    `Market Mood classification: ${mood} (${Math.round(valueRatio * 100)}% of positive P/E observations are ≤20x).`,
    `Quality Breadth: ${st.high_roe_cos.toLocaleString("en-IN")} companies deliver ROE ≥ 15% and ${st.low_debt_cos.toLocaleString("en-IN")} maintain Debt/Equity < 0.5.`,
    sectorObservation,
  ];

  const sections = [
    {
      heading: `1. Universe Valuation & Quality Breadth (ratio view refreshed ${dateStr})`,
      paragraphs: [
        `Of ${st.positive_pe_cos.toLocaleString("en-IN")} positive P/E observations, ${st.value_pe_cos.toLocaleString("en-IN")} are at or below 20x. ${st.high_roe_cos.toLocaleString("en-IN")} tracked rows report ROE of 15% or higher.`,
        `There are ${st.low_debt_cos.toLocaleString("en-IN")} tracked rows with recorded Debt/Equity below 0.5. Missing or nonpositive P/E values are excluded from the valuation-breadth denominator. These are descriptive observations, not a recommendation or an assurance of returns.`,
      ],
    },
    {
      heading: "2. Sector Valuation & Return Snapshot",
      paragraphs: [
        topSectors.length
          ? topSectors
              .map(
                (s) =>
                  `${s.sector}: Median P/E ${s.median_pe ?? "—"}x, Median ROE ${s.median_roe ?? "—"}% (${s.company_count} cos)`,
              )
              .join(" · ")
          : "No major-sector observations available.",
      ],
    },
  ];

  const chartData = {
    title: `Sector Median ROE Pulse (${dateStr})`,
    unit: "% ROE",
    bars: sectorsWithRoe.map((s) => ({
      label: s.sector,
      value: Number(s.median_roe),
      tone: Number(s.median_roe) >= 13 ? "good" : "accent",
    })),
  };

  const ctaLinks = [
    { label: "Explore Live Sectoral Heatmap →", href: "/sectors" },
    { label: "Run Value Bargains (P/E < 25) →", href: "/screens/7" },
  ];

  const published = await pool.query(
    `INSERT INTO research_articles (slug, title, category, mood, read_time, published_at, summary, key_takeaways, sections, chart_data, cta_links, is_daily_mood)
     VALUES ($1, $2, 'Daily Market Mood', $3, '3 min read', $4::date, $5, $6::jsonb, $7::jsonb, $8::jsonb, $9::jsonb, TRUE)
     ON CONFLICT (slug) DO UPDATE SET
       title = EXCLUDED.title,
       mood = EXCLUDED.mood,
       summary = EXCLUDED.summary,
       key_takeaways = EXCLUDED.key_takeaways,
       sections = EXCLUDED.sections,
       chart_data = EXCLUDED.chart_data
     RETURNING id`,
    [
      slug,
      title,
      mood,
      dateStr,
      summary,
      JSON.stringify(keyTakeaways),
      JSON.stringify(sections),
      JSON.stringify(chartData),
      JSON.stringify(ctaLinks),
    ],
  );
  if (published.rowCount !== 1)
    throw new Error(
      "Daily market article publication did not persist exactly one article",
    );

  return { slug, mood };
}

export const POST = handleSchedule((metadata) =>
  trackScheduledJob(
    "daily-market-article",
    metadata,
    ["research_articles"],
    async () => {
      const out = await generateDailyMarketMoodArticle();
      return {
        outcome: "SUCCEEDED",
        summary: `Published ${out.slug} (${out.mood})`,
      };
    },
  ),
);
