import { handleSchedule } from '@vercel/schedules';
import { pool } from '../../src/screener/db/pool.js';
import { trackScheduledJob } from '../../src/screener/analytics/scheduledJob.js';

export async function generateDailyMarketMoodArticle(): Promise<{ slug: string; mood: string }> {
  const [statsRes, sectorsRes] = await Promise.all([
    pool.query<{
      total_cos: number;
      high_roe_cos: number;
      value_pe_cos: number;
      low_debt_cos: number;
      latest_date: string | null;
    }>(`
      SELECT
        COUNT(*)::int AS total_cos,
        COUNT(*) FILTER (WHERE roe >= 15)::int AS high_roe_cos,
        COUNT(*) FILTER (WHERE pe_ratio > 0 AND pe_ratio <= 20)::int AS value_pe_cos,
        COUNT(*) FILTER (WHERE debt_to_equity IS NOT NULL AND debt_to_equity < 0.5)::int AS low_debt_cos,
        MAX(refreshed_at)::text AS latest_date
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
      WHERE sector IS NOT NULL AND sector <> 'Diversified & Services'
      GROUP BY sector
      ORDER BY SUM(market_cap) DESC NULLS LAST
      LIMIT 6
    `),
  ]);

  const st = statsRes.rows[0] || { total_cos: 0, high_roe_cos: 0, value_pe_cos: 0, low_debt_cos: 0, latest_date: null };
  const dateStr = (st.latest_date || new Date().toISOString().slice(0, 10)).slice(0, 10);
  const slug = `market-mood-${dateStr}`;

  const valueRatio = st.total_cos > 0 ? st.value_pe_cos / st.total_cos : 0;
  const mood = valueRatio >= 0.35 ? 'Value-Rich / Constructive' : valueRatio >= 0.22 ? 'Balanced / Selective' : 'Premium Valuation / Cautious';

  const topSectors = sectorsRes.rows;
  const topByRoe = [...topSectors].sort((a, b) => Number(b.median_roe || 0) - Number(a.median_roe || 0))[0];

  const title = `Daily Market Mood (${dateStr}): ${mood} — Breadth & Sector Valuation Pulse`;
  const summary = `Observed across ${st.total_cos.toLocaleString('en-IN')} active NSE/BSE equities as of ${dateStr}: ${st.high_roe_cos} companies earn ≥15% ROE, ${st.value_pe_cos} trade at P/E ≤20x, and ${topByRoe?.sector || 'IT'} leads major sectors on median ROE (${topByRoe?.median_roe || '—'}%).`;

  const keyTakeaways = [
    `Market Mood Signal: ${mood} (${Math.round(valueRatio * 100)}% of active equities trade at P/E ≤ 20x).`,
    `Quality Breadth: ${st.high_roe_cos.toLocaleString('en-IN')} companies deliver ROE ≥ 15% and ${st.low_debt_cos.toLocaleString('en-IN')} maintain Debt/Equity < 0.5.`,
    `Sector Leader on Profitability: ${topByRoe?.sector || 'Information Technology'} (Median ROE ${topByRoe?.median_roe || '—'}%, Median P/E ${topByRoe?.median_pe || '—'}x).`,
  ];

  const sections = [
    {
      heading: `1. Universe Valuation & Quality Breadth (${dateStr})`,
      paragraphs: [
        `Out of ${st.total_cos.toLocaleString('en-IN')} active listed companies in Indiscreener, ${st.value_pe_cos.toLocaleString('en-IN')} currently trade below 20x trailing earnings while ${st.high_roe_cos.toLocaleString('en-IN')} generate Return on Equity of 15% or higher.`,
        `When value-zone breadth remains above 25% alongside strong balance-sheet health (${st.low_debt_cos.toLocaleString('en-IN')} low-leverage companies), bottom-up screening remains rewarding without stretching valuation risk.`,
      ],
    },
    {
      heading: '2. Sector Valuation & Return Snapshot',
      paragraphs: [
        topSectors.map((s) => `${s.sector}: Median P/E ${s.median_pe ?? '—'}x, Median ROE ${s.median_roe ?? '—'}% (${s.company_count} cos)`).join(' · '),
      ],
    },
  ];

  const chartData = {
    title: `Sector Median ROE Pulse (${dateStr})`,
    unit: '% ROE',
    bars: topSectors.map((s) => ({
      label: s.sector,
      value: Number(s.median_roe || 0),
      tone: Number(s.median_roe || 0) >= 13 ? 'good' : 'accent',
    })),
  };

  const ctaLinks = [
    { label: 'Explore Live Sectoral Heatmap →', href: '/sectors' },
    { label: 'Run Value Bargains (P/E < 25) →', href: '/screens/7' },
  ];

  await pool.query(
    `INSERT INTO research_articles (slug, title, category, mood, read_time, published_at, summary, key_takeaways, sections, chart_data, cta_links, is_daily_mood)
     VALUES ($1, $2, 'Daily Market Mood', $3, '3 min read', $4::date, $5, $6::jsonb, $7::jsonb, $8::jsonb, $9::jsonb, TRUE)
     ON CONFLICT (slug) DO UPDATE SET
       title = EXCLUDED.title,
       mood = EXCLUDED.mood,
       summary = EXCLUDED.summary,
       key_takeaways = EXCLUDED.key_takeaways,
       sections = EXCLUDED.sections,
       chart_data = EXCLUDED.chart_data`,
    [slug, title, mood, dateStr, summary, JSON.stringify(keyTakeaways), JSON.stringify(sections), JSON.stringify(chartData), JSON.stringify(ctaLinks)],
  );

  return { slug, mood };
}

export const POST = handleSchedule(metadata => trackScheduledJob(
  'daily-market-article', metadata,
  ['research_articles'],
  async () => {
    const out = await generateDailyMarketMoodArticle();
    return { outcome: 'SUCCEEDED', summary: `Published ${out.slug} (${out.mood})` };
  },
));
