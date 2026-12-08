import { Router } from 'express';
import type { Request, Response } from 'express';
import { pool } from '../../db/pool.js';

export const feedRouter = Router();

// Feed: corporate announcements, quarterly results, insider trades
feedRouter.get('/', async (req: Request, res: Response) => {
  const limit = Math.min(100, Math.max(1, parseInt(String(req.query.limit || '30'), 10) || 30));

  // 1. Fetch recent filings / announcements
  const filingsPromise = pool.query(
    `SELECT d.id, 'FILING' as feed_type, d.category, d.title, d.date, d.url, c.symbol, c.name
     FROM documents_and_filings d
     JOIN companies c ON c.id = d.company_id
     ORDER BY d.date DESC
     LIMIT $1`,
    [limit]
  );

  // 2. Fetch insider transactions (SEBI SAST)
  const insiderPromise = pool.query(
    `SELECT it.id, 'INSIDER_TRADE' as feed_type, it.category,
            CONCAT(it.person_name, ' (', it.category, ') ', it.transaction_type, ' of ', it.num_shares, ' shares (₹', it.value_cr, ' Cr)') AS title,
            it.date, '' as url, c.symbol, c.name
     FROM insider_trades it
     JOIN companies c ON c.id = it.company_id
     ORDER BY it.date DESC
     LIMIT $1`,
    [limit]
  );

  const [filings, insider] = await Promise.all([filingsPromise, insiderPromise]);

  const combined = [...filings.rows, ...insider.rows]
    .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
    .slice(0, limit);

  res.setHeader('Cache-Control', 'public, s-maxage=300, stale-while-revalidate=600');
  return res.json(combined);
});

// Dedicated Market & Company News endpoint (separated from statutory filings)
feedRouter.get('/news', async (req: Request, res: Response) => {
  const limit = Math.min(100, Math.max(1, parseInt(String(req.query.limit || '40'), 10) || 40));
  const symbol = String(req.query.symbol || '').trim().toUpperCase();
  const category = String(req.query.category || '').trim().toUpperCase();

  const where: string[] = [];
  const params: unknown[] = [];
  let idx = 1;
  if (symbol) {
    where.push(`mn.symbol = $${idx++}`);
    params.push(symbol);
  }
  if (category && category !== 'ALL') {
    where.push(`mn.category = $${idx++}`);
    params.push(category);
  }
  const whereSql = where.length > 0 ? `WHERE ${where.join(' AND ')}` : '';
  params.push(limit);

  const newsRes = await pool.query(
    `SELECT mn.id, mn.symbol, c.name AS company_name, c.sector, mn.category, mn.title, mn.source_name,
            to_char(mn.published_at, 'YYYY-MM-DD') AS published_at, mn.url
     FROM market_news mn
     LEFT JOIN companies c ON c.id = mn.company_id
     ${whereSql}
     ORDER BY mn.published_at DESC, mn.id DESC
     LIMIT $${idx}`,
    params,
  );

  res.setHeader('Cache-Control', 'public, s-maxage=300, stale-while-revalidate=600');
  return res.json(newsRes.rows);
});

// Research Articles & Daily Market-Mood Pulse
feedRouter.get('/articles', async (req: Request, res: Response) => {
  const category = String(req.query.category || '').trim();
  const limit = Math.min(100, Math.max(1, parseInt(String(req.query.limit || '50'), 10) || 50));
  const where = category && category !== 'All' ? `WHERE category = $1` : '';
  const params: unknown[] = category && category !== 'All' ? [category, limit] : [limit];
  const limitParam = category && category !== 'All' ? '$2' : '$1';

  const result = await pool.query(
    `SELECT id, slug, title, category, mood, read_time, to_char(published_at, 'YYYY-MM-DD') AS published_at,
            summary, key_takeaways, sections, chart_data, cta_links, is_daily_mood
     FROM research_articles
     ${where}
     ORDER BY is_daily_mood DESC, published_at DESC, id ASC
     LIMIT ${limitParam}`,
    params,
  );
  res.setHeader('Cache-Control', 'public, s-maxage=300, stale-while-revalidate=600');
  return res.json(result.rows);
});

feedRouter.get('/articles/:slug', async (req: Request, res: Response) => {
  const slug = String(req.params.slug || '').trim().toLowerCase();
  const result = await pool.query(
    `SELECT id, slug, title, category, mood, read_time, to_char(published_at, 'YYYY-MM-DD') AS published_at,
            summary, key_takeaways, sections, chart_data, cta_links, is_daily_mood
     FROM research_articles
     WHERE slug = $1`,
    [slug],
  );
  if (result.rows.length === 0) return res.status(404).json({ error: 'Article not found' });
  return res.json(result.rows[0]);
});

feedRouter.post('/digest-subscribe', async (req: Request, res: Response) => {
  const email = String(req.body?.email || '').trim().toLowerCase();
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return res.status(400).json({ error: 'Valid email address is required.' });
  }
  await pool.query(`
    CREATE TABLE IF NOT EXISTS digest_subscribers (
      id SERIAL PRIMARY KEY,
      email TEXT NOT NULL UNIQUE,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `);
  await pool.query(
    `INSERT INTO digest_subscribers (email) VALUES ($1) ON CONFLICT (email) DO NOTHING`,
    [email],
  );
  return res.status(201).json({ subscribed: true, email });
});
