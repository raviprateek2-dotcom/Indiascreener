import { Router } from "express";
import type { Request, Response } from "express";
import { pool } from "../../db/pool.js";
import { compileFormulaToSQL } from "../../formula/compiler.js";
import { METRIC_WHITELIST } from "../../formula/metrics.js";
import {
  HNI_COUNTER_GUIDANCE,
  SCREENER_4Q_PROFILES,
} from "../../domain/screener4q.js";
import { marketSessionStatus } from "../../ingestion/marketCalendar.js";
import { logAuditEvent } from "../middleware.js";

export const screenerRouter = Router();

function precedingTradingDay(session: string): string | null {
  if (marketSessionStatus(session) !== "TRADING") return null;
  const date = new Date(session + "T12:00:00Z");
  for (let days = 0; days < 10; days++) {
    date.setUTCDate(date.getUTCDate() - 1);
    const iso = date.toISOString().slice(0, 10);
    const state = marketSessionStatus(iso);
    if (state === "UNKNOWN") return null;
    if (state === "TRADING") return iso;
  }
  return null;
}

// 1. Execute Custom Formula Query
screenerRouter.post("/run", async (req: Request, res: Response) => {
  const {
    formula,
    limit = 50,
    offset = 0,
    sortBy = "market_cap",
    sortOrder = "DESC",
  } = req.body;

  if (!formula || typeof formula !== "string") {
    return res.status(400).json({ error: "Valid formula string is required." });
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
      pool.query(`SELECT COUNT(*) FILTER (WHERE current_price <= 0 OR market_cap <= 0)::int AS excluded,
        (SELECT COUNT(*)::int FROM mv_company_ttm_ratios) AS universe FROM companies`),
    ]);

    const total = parseInt(countResult.rows[0]?.total || "0", 10);
    const { excluded: excludedCount, universe: universeTotal } =
      excludedRes.rows[0];
    const rows = dataResult.rows;
    if (req.body.includeDailyMove === true && rows.length > 0) {
      const moves = await pool.query<{
        id: number;
        price_date: string;
        prior_date: string | null;
        daily_change_pct: number | null;
      }>(
        `SELECT c.id, latest.date::text AS price_date, previous.date::text AS prior_date,
          CASE WHEN latest.close = c.current_price AND latest.valid_bar AND previous.valid_bar AND NOT EXISTS (
            SELECT 1 FROM corporate_actions a WHERE a.company_id = c.id
              AND a.ex_date > previous.date AND a.ex_date <= latest.date
              AND upper(a.action_type) IN ('SPLIT', 'BONUS', 'RIGHTS', 'DEMERGER', 'CONSOLIDATION')
          ) THEN ((latest.close / previous.close - 1) * 100)::double precision END AS daily_change_pct
        FROM companies c
        JOIN LATERAL (
          SELECT p.date, p.close, to_jsonb(p)->>'source' AS source,
                 p.low > 0 AND p.open BETWEEN p.low AND p.high AND p.close BETWEEN p.low AND p.high AS valid_bar
          FROM price_history p
          WHERE p.company_id = c.id
          ORDER BY p.date DESC LIMIT 1
        ) latest ON latest.source IN ('NSE_BHAVCOPY', 'BSE_BHAVCOPY')
        LEFT JOIN LATERAL (
          SELECT p.date, p.close, to_jsonb(p)->>'source' AS source,
                 p.low > 0 AND p.open BETWEEN p.low AND p.high AND p.close BETWEEN p.low AND p.high AS valid_bar
          FROM price_history p
          WHERE p.company_id = c.id AND p.date < latest.date
          ORDER BY p.date DESC LIMIT 1
        ) previous ON previous.source = latest.source
        WHERE c.id = ANY($1::int[])`,
        [rows.map((row) => row.company_id)],
      );
      const byCompany = new Map(moves.rows.map((row) => [row.id, row]));
      for (const row of rows) {
        const move = byCompany.get(row.company_id);
        row.daily_change_pct =
          move?.prior_date &&
          move.prior_date === precedingTradingDay(move.price_date)
            ? move.daily_change_pct
            : null;
        row.price_date = move?.price_date ?? null;
      }
    }

    return res.json({
      formula,
      whereClause: compiled.whereClause,
      total,
      excludedCount,
      universeTotal,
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
screenerRouter.post("/validate", (req: Request, res: Response) => {
  const { formula } = req.body;
  if (!formula || typeof formula !== "string") {
    return res
      .status(400)
      .json({ valid: false, error: "Formula string is required." });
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
screenerRouter.get("/metrics", (_req: Request, res: Response) => {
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
screenerRouter.get("/profiles", (_req: Request, res: Response) => {
  return res.json({
    profiles: SCREENER_4Q_PROFILES,
    counterSegment: HNI_COUNTER_GUIDANCE,
  });
});

// 3. Pre-built Screens Library
screenerRouter.get("/prebuilt", async (_req: Request, res: Response) => {
  const result = await pool.query(
    `SELECT id, name, description, formula, columns FROM saved_screens WHERE is_prebuilt = TRUE ORDER BY id ASC`,
  );
  return res.json(result.rows);
});

// 3b. Categorized Screens Directory (Screener.in Screens Hub)
screenerRouter.get("/categories", async (_req: Request, res: Response) => {
  const result = await pool.query(
    `SELECT id, name, description, formula, columns FROM saved_screens WHERE is_prebuilt = TRUE ORDER BY id ASC`,
  );
  const allScreens = result.rows;

  const categories = [
    {
      category: "Popular Screens",
      description:
        "The most tracked financial formulas inspired by legendary value investors.",
      screens: allScreens.filter((s) =>
        [
          "Magic Formula (Greenblatt)",
          "High Growth Compounders",
          "Piotroski High Quality Screen",
        ].includes(s.name),
      ),
    },
    {
      category: "Valuation & Bargains",
      description:
        "Identify companies trading at significant discounts to intrinsic earnings power.",
      screens: allScreens.filter((s) =>
        ["Value Bargains with Low P/E", "Undervalued Dividend Stars"].includes(
          s.name,
        ),
      ),
    },
    {
      category: "Quality & Balance Sheet Fortress",
      description:
        "Zero-debt leaders and companies with formidable economic moats and pricing power.",
      screens: allScreens.filter((s) =>
        [
          "Debt-Free High Return Giants",
          "High Operating Margin Leaders",
        ].includes(s.name),
      ),
    },
    {
      category: "Growth & Expansion",
      description:
        "Enterprises demonstrating outstanding top-line compounding and rapid operational scale.",
      screens: allScreens.filter((s) =>
        ["High Sales Growth Compounders"].includes(s.name),
      ),
    },
  ];

  return res.json({ categories, allScreens });
});

// 4. User Saved Screens (requires authentication)
screenerRouter.get("/saved", async (req: Request, res: Response) => {
  const userId = req.user?.id;
  if (!userId) {
    return res
      .status(401)
      .json({ error: "Authentication required to view saved screens." });
  }
  const result = await pool.query(
    `SELECT id, name, description, formula, columns, alerts_enabled, created_at
     FROM saved_screens
     WHERE user_id = $1 AND is_prebuilt = FALSE
     ORDER BY created_at DESC`,
    [userId],
  );
  return res.json(result.rows);
});

screenerRouter.post("/saved", async (req: Request, res: Response) => {
  const userId = req.user?.id;
  if (!userId) {
    return res
      .status(401)
      .json({ error: "Authentication required to save screens." });
  }
  const {
    name,
    description,
    formula,
    columns = [],
    alertsEnabled = false,
  } = req.body;

  if (!name || !formula) {
    return res.status(400).json({ error: "Name and formula are required." });
  }

  // Validate formula before saving!
  try {
    compileFormulaToSQL(formula);
  } catch (err: any) {
    return res
      .status(400)
      .json({ error: `Formula syntax invalid: ${err.message}` });
  }

  const result = await pool.query(
    `INSERT INTO saved_screens (user_id, name, description, formula, columns, is_prebuilt, alerts_enabled)
     VALUES ($1, $2, $3, $4, $5, FALSE, $6)
     RETURNING id, name, formula, alerts_enabled`,
    [
      userId,
      name,
      description || "",
      formula,
      JSON.stringify(columns),
      alertsEnabled,
    ],
  );

  await logAuditEvent(
    userId,
    "CREATE_SAVED_SCREEN",
    "saved_screen",
    result.rows[0].id.toString(),
    req,
    { name },
  );

  return res.status(201).json(result.rows[0]);
});
