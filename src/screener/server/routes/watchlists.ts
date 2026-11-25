import { Router } from 'express';
import type { Request, Response } from 'express';
import { pool } from '../../db/pool.js';
import { logAuditEvent } from '../middleware.js';

export const watchlistsRouter = Router();

// Get user watchlists with companies
watchlistsRouter.get('/', async (req: Request, res: Response) => {
  const userId = req.user?.id || 1;

  const wlRes = await pool.query(
    `SELECT id, name, created_at FROM watchlists WHERE user_id = $1 ORDER BY id ASC`,
    [userId]
  );

  const watchlists = [];
  for (const wl of wlRes.rows) {
    const itemsRes = await pool.query(
      `SELECT wi.id, wi.notes, wi.added_at, c.id AS company_id, c.symbol, c.name, c.current_price, c.market_cap, mv.pe_ratio, mv.roce, mv.roe
       FROM watchlist_items wi
       JOIN companies c ON c.id = wi.company_id
       LEFT JOIN mv_company_ttm_ratios mv ON mv.company_id = c.id
       WHERE wi.watchlist_id = $1
       ORDER BY wi.added_at DESC`,
      [wl.id]
    );
    watchlists.push({
      ...wl,
      items: itemsRes.rows,
    });
  }

  return res.json(watchlists);
});

// Add stock to watchlist
watchlistsRouter.post('/items', async (req: Request, res: Response) => {
  const userId = req.user?.id || 1;
  const { watchlistId, companySymbol, notes } = req.body;

  if (!companySymbol) {
    return res.status(400).json({ error: 'Company symbol is required.' });
  }

  const compRes = await pool.query(`SELECT id FROM companies WHERE symbol = $1`, [companySymbol.toUpperCase()]);
  if (compRes.rows.length === 0) {
    return res.status(404).json({ error: `Company '${companySymbol}' not found.` });
  }
  const companyId = compRes.rows[0].id;

  // Find or create watchlist
  let targetWatchlistId = watchlistId;
  if (!targetWatchlistId) {
    const defaultWl = await pool.query(
      `SELECT id FROM watchlists WHERE user_id = $1 ORDER BY id ASC LIMIT 1`,
      [userId]
    );
    if (defaultWl.rows.length > 0) {
      targetWatchlistId = defaultWl.rows[0].id;
    } else {
      const created = await pool.query(
        `INSERT INTO watchlists (user_id, name) VALUES ($1, 'My Watchlist') RETURNING id`,
        [userId]
      );
      targetWatchlistId = created.rows[0].id;
    }
  }

  await pool.query(
    `INSERT INTO watchlist_items (watchlist_id, company_id, notes)
     VALUES ($1, $2, $3)
     ON CONFLICT (watchlist_id, company_id) DO UPDATE SET notes = EXCLUDED.notes`,
    [targetWatchlistId, companyId, notes || '']
  );

  await logAuditEvent(userId, 'ADD_TO_WATCHLIST', 'watchlist_item', `${targetWatchlistId}:${companyId}`, req, {
    symbol: companySymbol,
  });

  return res.status(201).json({ success: true, watchlistId: targetWatchlistId, companyId });
});
