import { Router } from 'express';
import type { Request, Response } from 'express';
import { pool } from '../../db/pool.js';
import { logAuditEvent } from '../middleware.js';

export const watchlistsRouter = Router();

// Get user watchlists with companies (single JOIN query, requires auth)
watchlistsRouter.get('/', async (req: Request, res: Response) => {
  const userId = req.user?.id;
  if (!userId) {
    return res.status(401).json({ error: 'Authentication required to access watchlists.' });
  }

  const joinedRes = await pool.query(
    `SELECT
       w.id AS watchlist_id, w.name AS watchlist_name, w.created_at AS watchlist_created_at,
       wi.id AS item_id, wi.notes, wi.added_at,
       c.id AS company_id, c.symbol, c.name, c.current_price, c.market_cap,
       mv.pe_ratio, mv.roce, mv.roe
     FROM watchlists w
     LEFT JOIN watchlist_items wi ON wi.watchlist_id = w.id
     LEFT JOIN companies c ON c.id = wi.company_id
     LEFT JOIN mv_company_ttm_ratios mv ON mv.company_id = c.id
     WHERE w.user_id = $1
     ORDER BY w.id ASC, wi.added_at DESC NULLS LAST`,
    [userId]
  );

  const wlMap = new Map<number, { id: number; name: string; created_at: string; items: Record<string, unknown>[] }>();
  for (const row of joinedRes.rows) {
    if (!wlMap.has(row.watchlist_id)) {
      wlMap.set(row.watchlist_id, {
        id: row.watchlist_id,
        name: row.watchlist_name,
        created_at: row.watchlist_created_at,
        items: [],
      });
    }
    if (row.company_id) {
      wlMap.get(row.watchlist_id)!.items.push({
        id: row.item_id,
        notes: row.notes,
        added_at: row.added_at,
        company_id: row.company_id,
        symbol: row.symbol,
        name: row.name,
        current_price: row.current_price,
        market_cap: row.market_cap,
        pe_ratio: row.pe_ratio,
        roce: row.roce,
        roe: row.roe,
      });
    }
  }

  return res.json(Array.from(wlMap.values()));
});

// Add stock to watchlist (requires auth)
watchlistsRouter.post('/items', async (req: Request, res: Response) => {
  const userId = req.user?.id;
  if (!userId) {
    return res.status(401).json({ error: 'Authentication required to modify watchlists.' });
  }
  const { watchlistId, companySymbol, notes } = req.body;

  if (!companySymbol) {
    return res.status(400).json({ error: 'Company symbol is required.' });
  }

  const compRes = await pool.query(`SELECT id FROM companies WHERE symbol = $1`, [companySymbol.toUpperCase()]);
  if (compRes.rows.length === 0) {
    return res.status(404).json({ error: `Company '${companySymbol}' not found.` });
  }
  const companyId = compRes.rows[0].id;

  // Find or verify ownership of watchlist
  let targetWatchlistId = watchlistId;
  if (targetWatchlistId) {
    const ownedWl = await pool.query(
      `SELECT id FROM watchlists WHERE id = $1 AND user_id = $2`,
      [targetWatchlistId, userId]
    );
    if (ownedWl.rows.length === 0) {
      return res.status(404).json({ error: 'Watchlist not found.' });
    }
  } else {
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

  const inserted = await pool.query(
    `INSERT INTO watchlist_items (watchlist_id, company_id, notes)
     VALUES ($1, $2, $3)
     ON CONFLICT (watchlist_id, company_id) DO UPDATE SET notes = EXCLUDED.notes
     RETURNING id`,
    [targetWatchlistId, companyId, notes || '']
  );

  await logAuditEvent(userId, 'ADD_TO_WATCHLIST', 'watchlist_item', `${targetWatchlistId}:${companyId}`, req, {
    symbol: companySymbol,
  });

  return res.status(201).json({ success: true, itemId: inserted.rows[0]?.id, watchlistId: targetWatchlistId, companyId });
});

// Remove stock from watchlist (scoped strictly to authenticated user's watchlists)
watchlistsRouter.delete('/items/:id', async (req: Request, res: Response) => {
  const userId = req.user?.id;
  if (!userId) {
    return res.status(401).json({ error: 'Authentication required to modify watchlists.' });
  }

  const itemId = parseInt(String(req.params.id), 10);
  if (Number.isNaN(itemId)) {
    return res.status(400).json({ error: 'Valid watchlist item ID is required.' });
  }

  const deleted = await pool.query(
    `DELETE FROM watchlist_items wi
     USING watchlists w
     WHERE wi.id = $1 AND wi.watchlist_id = w.id AND w.user_id = $2
     RETURNING wi.id`,
    [itemId, userId]
  );

  if (deleted.rows.length === 0) {
    return res.status(404).json({ error: 'Watchlist item not found.' });
  }

  await logAuditEvent(userId, 'REMOVE_FROM_WATCHLIST', 'watchlist_item', String(itemId), req);
  return res.json({ success: true, deletedId: itemId });
});
