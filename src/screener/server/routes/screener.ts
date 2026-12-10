import { Router } from 'express';
import type { Request, Response } from 'express';
import { pool } from '../../db/pool.js';
import { compileFormulaToSQL } from '../../formula/compiler.js';
import { METRIC_WHITELIST } from '../../formula/metrics.js';
import { HNI_COUNTER_GUIDANCE, SCREENER_4Q_PROFILES } from '../../domain/screener4q.js';
import { logAuditEvent } from '../middleware.js';

export const screenerRouter = Router();

// 1. Execute Custom Formula Query
screenerRouter.post('/run', async (req: Request, res: Response) => {
  const { formula, limit = 50, offset = 0, sortBy = 'market_cap', sortOrder = 'DESC' } = req.body;

  if (!formula || typeof formula !== 'string') {
    return res.status(400).json({ error: 'Valid formula string is required.' });
  }

  try {
    const compiled = compileFormulaToSQL(formula, {
      limit: Number(limit),
      offset: Number(offset),
      sortBy,
      sortOrder,
    });

    const [dataResult, countResult, excludedRes] = await Promise.all([
      pool.query(compiled.sql, compiled.params),
      pool.query(compiled.countSql, compiled.params.slice(0, -2)), // exclude limit and offset for count
      pool.query(`SELECT COUNT(*)::text AS cnt FROM companies WHERE current_price <= 0 OR market_cap <= 0`),
    ]);

    const total = parseInt(countResult.rows[0]?.total || '0', 10);
    const excludedCount = parseInt(excludedRes.rows[0]?.cnt || '0', 10);

    return res.json({
      formula,
      whereClause: compiled.whereClause,
      total,
      excludedCount,
      limit: Number(limit),
      offset: Number(offset),
      results: dataResult.rows,
    });
  } catch (err: any) {
    return res.status(400).json({
      error: err.message,
      formula,
    });
  }
});

// 1b. Validate Formula Syntax & Complexity without executing
screenerRouter.post('/validate', (req: Request, res: Response) => {
  const { formula } = req.body;
  if (!formula || typeof formula !== 'string') {
    return res.status(400).json({ valid: false, error: 'Formula string is required.' });
  }

  try {
    const compiled = compileFormulaToSQL(formula);
    return res.json({
      valid: true,
      formula,
      whereClause: compiled.whereClause,
      parameterCount: compiled.params.length - 2, // exclude limit and offset
    });
  } catch (err: any) {
    return res.json({
      valid: false,
      error: err.message,
    });
  }
});

// 2. Metric Catalog & Documentation for Formula Builder Autocomplete
screenerRouter.get('/metrics', (_req: Request, res: Response) => {
  const catalog = Object.entries(METRIC_WHITELIST).map(([alias, def]) => ({
    alias,
    displayName: def.displayName,
    description: def.description,
    unit: def.unit,
    dataType: def.dataType,
  }));
  return res.json(catalog);
});

// 2b. 4-Question Audience Screener Profiles & Guardrails
screenerRouter.get('/profiles', (_req: Request, res: Response) => {
  return res.json({
    profiles: SCREENER_4Q_PROFILES,
    counterSegment: HNI_COUNTER_GUIDANCE,
  });
});

// 3. Pre-built Screens Library
screenerRouter.get('/prebuilt', async (_req: Request, res: Response) => {
  const result = await pool.query(
    `SELECT id, name, description, formula, columns FROM saved_screens WHERE is_prebuilt = TRUE ORDER BY id ASC`
  );
  return res.json(result.rows);
});

// 3b. Categorized Screens Directory (Screener.in Screens Hub)
screenerRouter.get('/categories', async (_req: Request, res: Response) => {
  const result = await pool.query(
    `SELECT id, name, description, formula, columns FROM saved_screens WHERE is_prebuilt = TRUE ORDER BY id ASC`
  );
  const allScreens = result.rows;

  const categories = [
    {
      category: 'Popular Screens',
      description: 'The most tracked financial formulas inspired by legendary value investors.',
      screens: allScreens.filter(s => ['Magic Formula (Greenblatt)', 'High Growth Compounders', 'Piotroski High Quality Screen'].includes(s.name))
    },
    {
      category: 'Valuation & Bargains',
      description: 'Identify companies trading at significant discounts to intrinsic earnings power.',
      screens: allScreens.filter(s => ['Value Bargains with Low P/E', 'Undervalued Dividend Stars'].includes(s.name))
    },
    {
      category: 'Quality & Balance Sheet Fortress',
      description: 'Zero-debt leaders and companies with formidable economic moats and pricing power.',
      screens: allScreens.filter(s => ['Debt-Free High Return Giants', 'High Operating Margin Leaders'].includes(s.name))
    },
    {
      category: 'Growth & Expansion',
      description: 'Enterprises demonstrating outstanding top-line compounding and rapid operational scale.',
      screens: allScreens.filter(s => ['High Sales Growth Compounders'].includes(s.name))
    }
  ];

  return res.json({ categories, allScreens });
});

// 4. User Saved Screens (requires authentication)
screenerRouter.get('/saved', async (req: Request, res: Response) => {
  const userId = req.user?.id;
  if (!userId) {
    return res.status(401).json({ error: 'Authentication required to view saved screens.' });
  }
  const result = await pool.query(
    `SELECT id, name, description, formula, columns, alerts_enabled, created_at
     FROM saved_screens
     WHERE user_id = $1 AND is_prebuilt = FALSE
     ORDER BY created_at DESC`,
    [userId]
  );
  return res.json(result.rows);
});

screenerRouter.post('/saved', async (req: Request, res: Response) => {
  const userId = req.user?.id;
  if (!userId) {
    return res.status(401).json({ error: 'Authentication required to save screens.' });
  }
  const { name, description, formula, columns = [], alertsEnabled = false } = req.body;

  if (!name || !formula) {
    return res.status(400).json({ error: 'Name and formula are required.' });
  }

  // Validate formula before saving!
  try {
    compileFormulaToSQL(formula);
  } catch (err: any) {
    return res.status(400).json({ error: `Formula syntax invalid: ${err.message}` });
  }

  const result = await pool.query(
    `INSERT INTO saved_screens (user_id, name, description, formula, columns, is_prebuilt, alerts_enabled)
     VALUES ($1, $2, $3, $4, $5, FALSE, $6)
     RETURNING id, name, formula, alerts_enabled`,
    [userId, name, description || '', formula, JSON.stringify(columns), alertsEnabled]
  );

  await logAuditEvent(userId, 'CREATE_SAVED_SCREEN', 'saved_screen', result.rows[0].id.toString(), req, { name });

  return res.status(201).json(result.rows[0]);
});
