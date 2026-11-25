import { Router } from 'express';
import type { Request, Response } from 'express';
import { pool } from '../../db/pool.js';

export const feedRouter = Router();

// Feed: corporate announcements, quarterly results, insider trades
feedRouter.get('/', async (req: Request, res: Response) => {
  const limit = parseInt(req.query.limit as string || '30', 10);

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

  return res.json(combined);
});
