import { Router } from "express";
import type { Request, Response } from "express";
import { pool } from "../../db/pool.js";
import { logAuditEvent } from "../middleware.js";
import { analyzeUserPortfolio } from "../../application/portfolioResearch.js";
import {
  evaluateBroaderAlertsForUser,
  getAlertPreferences,
  unsubscribeAllAlerts,
  updateAlertPreferences,
} from "../../application/broaderAlerts.js";

export const watchlistsRouter = Router();

// Get user watchlists with companies (single JOIN query, requires auth)
watchlistsRouter.get("/", async (req: Request, res: Response) => {
  const userId = req.user?.id;
  if (!userId) {
    return res
      .status(401)
      .json({ error: "Authentication required to access watchlists." });
  }

  const joinedRes = await pool.query(
    `SELECT
       w.id AS watchlist_id, w.name AS watchlist_name, w.created_at AS watchlist_created_at,
       wi.id AS item_id, wi.notes, wi.added_at, wi.qty, wi.avg_price, wi.source_broker,
       c.id AS company_id, c.symbol, c.name, c.current_price, c.market_cap,
       mv.pe_ratio, mv.roce, mv.roe
     FROM watchlists w
     LEFT JOIN watchlist_items wi ON wi.watchlist_id = w.id
     LEFT JOIN companies c ON c.id = wi.company_id
     LEFT JOIN mv_company_ttm_ratios mv ON mv.company_id = c.id
     WHERE w.user_id = $1
     ORDER BY w.id ASC, wi.added_at DESC NULLS LAST`,
    [userId],
  );

  const wlMap = new Map<
    number,
    {
      id: number;
      name: string;
      created_at: string;
      items: Record<string, unknown>[];
    }
  >();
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
        qty: row.qty != null ? Number(row.qty) : null,
        avg_price: row.avg_price != null ? Number(row.avg_price) : null,
        source_broker: row.source_broker || null,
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
watchlistsRouter.post("/items", async (req: Request, res: Response) => {
  const userId = req.user?.id;
  if (!userId) {
    return res
      .status(401)
      .json({ error: "Authentication required to modify watchlists." });
  }
  const { watchlistId, companySymbol, notes, qty, avgPrice, sourceBroker } =
    req.body;

  if (!companySymbol) {
    return res.status(400).json({ error: "Company symbol is required." });
  }

  const compRes = await pool.query(
    `SELECT id FROM companies WHERE symbol = $1`,
    [String(companySymbol).toUpperCase()],
  );
  if (compRes.rows.length === 0) {
    return res
      .status(404)
      .json({ error: `Company '${companySymbol}' not found.` });
  }
  const companyId = compRes.rows[0].id;

  // Find or verify ownership of watchlist
  let targetWatchlistId = watchlistId;
  if (targetWatchlistId) {
    const ownedWl = await pool.query(
      `SELECT id FROM watchlists WHERE id = $1 AND user_id = $2`,
      [targetWatchlistId, userId],
    );
    if (ownedWl.rows.length === 0) {
      return res.status(404).json({ error: "Watchlist not found." });
    }
  } else {
    const defaultWl = await pool.query(
      `SELECT id FROM watchlists WHERE user_id = $1 ORDER BY id ASC LIMIT 1`,
      [userId],
    );
    if (defaultWl.rows.length > 0) {
      targetWatchlistId = defaultWl.rows[0].id;
    } else {
      const created = await pool.query(
        `INSERT INTO watchlists (user_id, name) VALUES ($1, 'My Watchlist') RETURNING id`,
        [userId],
      );
      targetWatchlistId = created.rows[0].id;
    }
  }

  const parsedQty =
    qty != null && Number.isFinite(Number(qty)) && Number(qty) > 0
      ? Number(qty)
      : null;
  const parsedAvg =
    avgPrice != null &&
    Number.isFinite(Number(avgPrice)) &&
    Number(avgPrice) > 0
      ? Number(avgPrice)
      : null;
  const broker = sourceBroker ? String(sourceBroker).slice(0, 48) : null;

  const inserted = await pool.query(
    `INSERT INTO watchlist_items (watchlist_id, company_id, notes, qty, avg_price, source_broker)
     VALUES ($1, $2, $3, $4, $5, $6)
     ON CONFLICT (watchlist_id, company_id) DO UPDATE SET
       notes = COALESCE(NULLIF(EXCLUDED.notes, ''), watchlist_items.notes),
       qty = COALESCE(EXCLUDED.qty, watchlist_items.qty),
       avg_price = COALESCE(EXCLUDED.avg_price, watchlist_items.avg_price),
       source_broker = COALESCE(EXCLUDED.source_broker, watchlist_items.source_broker)
     RETURNING id`,
    [targetWatchlistId, companyId, notes || "", parsedQty, parsedAvg, broker],
  );

  await logAuditEvent(
    userId,
    "ADD_TO_WATCHLIST",
    "watchlist_item",
    `${targetWatchlistId}:${companyId}`,
    req,
    {
      symbol: companySymbol,
    },
  );

  return res.status(201).json({
    success: true,
    itemId: inserted.rows[0]?.id,
    watchlistId: targetWatchlistId,
    companyId,
  });
});

// Batch import read-only broker positions (requires auth)
watchlistsRouter.post(
  "/import-positions",
  async (req: Request, res: Response) => {
    const userId = req.user?.id;
    if (!userId) {
      return res
        .status(401)
        .json({ error: "Authentication required to import broker holdings." });
    }

    const rawPositions = Array.isArray(req.body?.positions)
      ? req.body.positions.slice(0, 50)
      : [];
    if (rawPositions.length === 0) {
      return res
        .status(400)
        .json({ error: "At least one holding position is required." });
    }

    let targetWatchlistId = req.body?.watchlistId;
    if (targetWatchlistId) {
      const ownedWl = await pool.query(
        `SELECT id FROM watchlists WHERE id = $1 AND user_id = $2`,
        [targetWatchlistId, userId],
      );
      if (ownedWl.rows.length === 0)
        return res.status(404).json({ error: "Watchlist not found." });
    } else {
      const defaultWl = await pool.query(
        `SELECT id FROM watchlists WHERE user_id = $1 ORDER BY id ASC LIMIT 1`,
        [userId],
      );
      if (defaultWl.rows.length > 0) {
        targetWatchlistId = defaultWl.rows[0].id;
      } else {
        const created = await pool.query(
          `INSERT INTO watchlists (user_id, name) VALUES ($1, 'My Watchlist') RETURNING id`,
          [userId],
        );
        targetWatchlistId = created.rows[0].id;
      }
    }

    const normalized = rawPositions
      .map((p: Record<string, unknown>) => ({
        symbol: String(p?.symbol || "")
          .trim()
          .toUpperCase()
          .replace(/[^A-Z0-9._&-]/g, ""),
        qty:
          p?.qty != null && Number.isFinite(Number(p.qty)) && Number(p.qty) > 0
            ? Number(p.qty)
            : null,
        avgPrice:
          p?.avgPrice != null &&
          Number.isFinite(Number(p.avgPrice)) &&
          Number(p.avgPrice) > 0
            ? Number(p.avgPrice)
            : null,
        sourceBroker: p?.sourceBroker
          ? String(p.sourceBroker).slice(0, 48)
          : "Broker CSV",
      }))
      .filter(
        (p: { symbol: string }) =>
          p.symbol.length >= 2 && p.symbol.length <= 20,
      );

    const symList = Array.from(
      new Set(normalized.map((p: { symbol: string }) => p.symbol)),
    );
    const compRes = await pool.query<{ id: number; symbol: string }>(
      `SELECT id, symbol FROM companies WHERE symbol = ANY($1::text[])`,
      [symList],
    );
    const compMap = new Map(
      compRes.rows.map((r) => [r.symbol.toUpperCase(), r.id]),
    );

    let importedCount = 0;
    const skippedSymbols: string[] = [];
    for (const pos of normalized) {
      const companyId = compMap.get(pos.symbol);
      if (!companyId) {
        skippedSymbols.push(pos.symbol);
        continue;
      }
      await pool.query(
        `INSERT INTO watchlist_items (watchlist_id, company_id, notes, qty, avg_price, source_broker)
       VALUES ($1, $2, '', $3, $4, $5)
       ON CONFLICT (watchlist_id, company_id) DO UPDATE SET
         qty = COALESCE(EXCLUDED.qty, watchlist_items.qty),
         avg_price = COALESCE(EXCLUDED.avg_price, watchlist_items.avg_price),
         source_broker = COALESCE(EXCLUDED.source_broker, watchlist_items.source_broker)`,
        [targetWatchlistId, companyId, pos.qty, pos.avgPrice, pos.sourceBroker],
      );
      importedCount++;
    }

    await logAuditEvent(
      userId,
      "IMPORT_BROKER_POSITIONS",
      "watchlist",
      String(targetWatchlistId),
      req,
      {
        importedCount,
        skippedCount: skippedSymbols.length,
      },
    );

    return res.status(200).json({
      success: true,
      watchlistId: targetWatchlistId,
      importedCount,
      skippedSymbols,
    });
  },
);

// Remove stock from watchlist (scoped strictly to authenticated user's watchlists)
watchlistsRouter.delete("/items/:id", async (req: Request, res: Response) => {
  const userId = req.user?.id;
  if (!userId) {
    return res
      .status(401)
      .json({ error: "Authentication required to modify watchlists." });
  }

  const itemId = parseInt(String(req.params.id), 10);
  if (Number.isNaN(itemId)) {
    return res
      .status(400)
      .json({ error: "Valid watchlist item ID is required." });
  }

  const deleted = await pool.query(
    `DELETE FROM watchlist_items wi
     USING watchlists w
     WHERE wi.id = $1 AND wi.watchlist_id = w.id AND w.user_id = $2
     RETURNING wi.id`,
    [itemId, userId],
  );

  if (deleted.rows.length === 0) {
    return res.status(404).json({ error: "Watchlist item not found." });
  }

  await logAuditEvent(
    userId,
    "REMOVE_FROM_WATCHLIST",
    "watchlist_item",
    String(itemId),
    req,
  );
  return res.json({ success: true, deletedId: itemId });
});

// Conversational portfolio research (P07 - strictly authenticated user-owned holdings, never public MCP)
watchlistsRouter.post("/research", async (req: Request, res: Response) => {
  const userId = req.user?.id;
  if (!userId) {
    return res
      .status(401)
      .json({ error: "Authentication required for portfolio research." });
  }
  const question =
    typeof req.body?.question === "string" && req.body.question.trim()
      ? req.body.question.trim().slice(0, 400)
      : "Summarize my portfolio weights and concentration";
  const result = await analyzeUserPortfolio(userId, question);
  res.set("Cache-Control", "no-store");
  return res.json(result);
});

// Broader alert preferences, evaluation, and opt-out/unsubscribe (P08)
watchlistsRouter.get(
  "/alerts/preferences",
  async (req: Request, res: Response) => {
    const userId = req.user?.id;
    if (!userId)
      return res.status(401).json({ error: "Authentication required." });
    return res.json(await getAlertPreferences(userId));
  },
);

watchlistsRouter.put(
  "/alerts/preferences",
  async (req: Request, res: Response) => {
    const userId = req.user?.id;
    if (!userId)
      return res.status(401).json({ error: "Authentication required." });
    const updated = await updateAlertPreferences(userId, req.body || {});
    return res.json(updated);
  },
);

watchlistsRouter.post(
  "/alerts/unsubscribe",
  async (req: Request, res: Response) => {
    const userId = req.user?.id;
    if (!userId)
      return res.status(401).json({ error: "Authentication required." });
    const updated = await unsubscribeAllAlerts(userId);
    return res.json({ unsubscribed: true, preferences: updated });
  },
);

watchlistsRouter.post(
  "/alerts/evaluate",
  async (req: Request, res: Response) => {
    const userId = req.user?.id;
    if (!userId)
      return res.status(401).json({ error: "Authentication required." });
    const result = await evaluateBroaderAlertsForUser(userId);
    return res.json(result);
  },
);

watchlistsRouter.get(
  "/alerts/notifications",
  async (req: Request, res: Response) => {
    const userId = req.user?.id;
    if (!userId)
      return res.status(401).json({ error: "Authentication required." });
    const rowsRes = await pool
      .query(
        `SELECT id, title, body, href, dedup_key, is_read, created_at::text
     FROM user_notifications
     WHERE user_id = $1
     ORDER BY created_at DESC, id DESC
     LIMIT 30`,
        [userId],
      )
      .catch(() => ({ rows: [] }));
    return res.json({ notifications: rowsRes.rows });
  },
);
