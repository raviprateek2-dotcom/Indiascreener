import { Router } from "express";
import type { Request, Response } from "express";
import crypto from "crypto";
import { pool } from "../../db/pool.js";
import { deleteUserResearchThreads } from "../../application/researchChat.js";
import { getJwtSecret, logAuditEvent } from "../middleware.js";
import { cache } from "../../cache/redis.js";

export const dpdpRouter = Router();

/**
 * DPDP Act 2023 Compliance - Section 11: Right to Access Information about Personal Data
 * Allows the Data Principal (user) to obtain a structured portable export of all personal data,
 * watchlists, saved screens, alerts, and activity history.
 */
dpdpRouter.get("/export-data", async (req: Request, res: Response) => {
  const userId = req.user?.id;
  if (!userId) {
    return res
      .status(401)
      .json({ error: "Authentication required to export personal data." });
  }

  const [
    userRes,
    watchlistsRes,
    screensRes,
    alertsRes,
    auditRes,
    prefsRes,
    apiKeysRes,
    notifRes,
  ] = await Promise.all([
    pool.query(
      `SELECT id, email, tier, full_name, created_at FROM users WHERE id = $1`,
      [userId],
    ),
    pool.query(
      `SELECT w.id, w.name, wi.company_id, wi.notes, wi.added_at
       FROM watchlists w
       LEFT JOIN watchlist_items wi ON wi.watchlist_id = w.id
       WHERE w.user_id = $1`,
      [userId],
    ),
    pool.query(
      `SELECT id, name, description, formula, columns, alerts_enabled, created_at
       FROM saved_screens
       WHERE user_id = $1`,
      [userId],
    ),
    pool.query(`SELECT * FROM screen_alerts WHERE user_id = $1`, [userId]),
    pool.query(
      `SELECT action, resource_type, ip_address, timestamp
       FROM audit_logs
       WHERE user_id = $1
       ORDER BY timestamp DESC
       LIMIT 1001`,
      [userId],
    ),
    pool.query(
      `SELECT audience_mode, default_capital_inr, risk_per_trade_pct, max_position_pct, exit_rules, updated_at
       FROM user_preferences
       WHERE user_id = $1`,
      [userId],
    ),
    pool.query(
      `SELECT id, label, key_prefix, last_used_at, created_at
       FROM user_api_keys
       WHERE user_id = $1
       ORDER BY created_at DESC`,
      [userId],
    ),
    pool.query(
      `SELECT id, title, body, href, is_read, created_at
       FROM user_notifications
       WHERE user_id = $1
       ORDER BY created_at DESC
       LIMIT 200`,
      [userId],
    ),
  ]);

  await logAuditEvent(
    userId,
    "DPDP_DATA_EXPORT_REQUESTED",
    "user",
    userId.toString(),
    req,
  );

  const auditLogTruncated = auditRes.rows.length > 1000;
  const recentActivity = auditLogTruncated
    ? auditRes.rows.slice(0, 1000)
    : auditRes.rows;

  return res.json({
    complianceNotice:
      "Data Principal Export generated under Digital Personal Data Protection Act, 2023 (DPDP)",
    exportTimestamp: new Date().toISOString(),
    profile: userRes.rows[0] || null,
    preferences: prefsRes.rows[0] || null,
    apiKeys: apiKeysRes.rows,
    notifications: notifRes.rows,
    watchlists: watchlistsRes.rows,
    savedScreens: screensRes.rows,
    screenAlerts: alertsRes.rows,
    recentActivity,
    auditLogTruncated,
  });
});

/**
 * DPDP Act 2023 Compliance - Section 12: Right to Correction and Erasure of Personal Data
 * Allows the Data Principal to delete their account and personal information.
 */
dpdpRouter.post("/delete-account", async (req: Request, res: Response) => {
  res.set("Cache-Control", "no-store");
  const userId = req.user?.id;
  if (!userId || req.authMethod !== "session") {
    return res.status(401).json({
      error: "A signed-in account session is required to request erasure.",
    });
  }

  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const account = (
      await client.query<{ email: string }>(
        "SELECT email FROM users WHERE id=$1 FOR UPDATE",
        [userId],
      )
    ).rows[0];
    if (!account) {
      await client.query("ROLLBACK");
      return res.status(404).json({ error: "Account no longer exists." });
    }

    // Fail closed before deleting the account if the known active cache
    // stores cannot acknowledge their cleanup. Retrying is safe; the
    // relational account is not removed on a cache failure.
    const resetTarget = crypto
      .createHash("sha256")
      .update(account.email)
      .digest("hex");
    const emailTarget = crypto
      .createHmac("sha256", getJwtSecret())
      .update(JSON.stringify(["account-email", userId, account.email]))
      .digest("hex");
    try {
      await deleteUserResearchThreads(userId, true);
      await cache.deleteByPrefix(`search-ai:quota:{user:${userId}}:`, true);
      await cache.deleteByPrefix(`mcp:quota:{user:${userId}}:`, true);
      await cache.deleteVerificationCode("reset", resetTarget, true);
      await cache.deleteVerificationCode("account-email", emailTarget, true);
    } catch {
      await client.query("ROLLBACK");
      return res.status(503).json({
        error:
          "Account not deleted; active cache cleanup was incomplete. Retry the request.",
        accountDeleted: false,
      });
    }

    // Audit evidence is a separate, intentionally retained store. Avoid
    // putting the email or IP into the erasure event itself.
    await client.query(
      `INSERT INTO audit_logs(user_id,action,resource_type,resource_id,metadata)
       VALUES ($1,'DPDP_ACTIVE_ACCOUNT_DELETED','user',$2,$3::jsonb)`,
      [
        userId,
        String(userId),
        JSON.stringify({
          scope: "active_account_and_cascading_records",
          externalErasureVerified: false,
        }),
      ],
    );
    // The public newsletter table has no user foreign key. Remove exactly
    // the account email; never touch unrelated subscription rows.
    await client.query("DELETE FROM digest_subscribers WHERE email=$1", [
      account.email,
    ]);
    const deleted = await client.query(
      "DELETE FROM users WHERE id=$1 RETURNING id",
      [userId],
    );
    if (deleted.rowCount !== 1)
      throw new Error("Account deletion not confirmed");
    await client.query("COMMIT");

    return res.json({
      success: true,
      accountDeleted: true,
      erasureStatus: "ACTIVE_ACCOUNT_DELETED",
      fullErasureVerified: false,
      scope: {
        deleted: [
          "active account",
          "account-linked relational records",
          "matching local digest subscription",
          "current instance research memory",
          "known shared research and account quota caches",
          "account verification and reset codes",
        ],
        retainedOrUnverified: [
          "security, audit and billing evidence",
          "emails already delivered",
          "other instance memory and in-flight requests",
          "external processors and provider records",
          "backups and restore copies",
        ],
      },
      message:
        "Your active account and linked data were deleted. Audit or billing evidence and other unverified processor, backup and in-flight copies are not certified erased.",
    });
  } catch {
    await client.query("ROLLBACK").catch(() => {});
    return res.status(500).json({
      error:
        "Could not confirm deletion of the active account. No complete erasure is claimed.",
    });
  } finally {
    client.release();
  }
});

dpdpRouter.get("/notifications", async (req: Request, res: Response) => {
  const userId = req.user?.id;
  if (!userId)
    return res.status(401).json({ error: "Authentication required." });
  const { rows } = await pool.query(
    `SELECT id, title, body, href, is_read, created_at
     FROM user_notifications
     WHERE user_id = $1
     ORDER BY created_at DESC
     LIMIT 30`,
    [userId],
  );
  const unreadCount = rows.filter((r) => !r.is_read).length;
  return res.json({ notifications: rows, unreadCount });
});

dpdpRouter.post("/notifications/read", async (req: Request, res: Response) => {
  const userId = req.user?.id;
  if (!userId)
    return res.status(401).json({ error: "Authentication required." });
  await pool.query(
    `UPDATE user_notifications SET is_read = TRUE WHERE user_id = $1 AND is_read = FALSE`,
    [userId],
  );
  return res.json({ ok: true });
});

dpdpRouter.get("/api-keys", async (req: Request, res: Response) => {
  const userId = req.user?.id;
  if (!userId)
    return res.status(401).json({ error: "Authentication required." });
  const { rows } = await pool.query(
    `SELECT id, label, key_prefix, last_used_at, created_at
     FROM user_api_keys
     WHERE user_id = $1
     ORDER BY created_at DESC`,
    [userId],
  );
  return res.json({ keys: rows });
});

dpdpRouter.post("/api-keys", async (req: Request, res: Response) => {
  const userId = req.user?.id;
  if (!userId)
    return res.status(401).json({ error: "Authentication required." });
  const label = String(req.body?.label || "Quant API Key")
    .trim()
    .slice(0, 60);
  if (!label) return res.status(400).json({ error: "Key label is required." });

  const existingCount = await pool.query<{ cnt: string }>(
    `SELECT COUNT(*)::text AS cnt FROM user_api_keys WHERE user_id = $1`,
    [userId],
  );
  if (parseInt(existingCount.rows[0]?.cnt || "0", 10) >= 5) {
    return res
      .status(400)
      .json({ error: "Maximum 5 active API keys per account." });
  }

  const rawKey = `indis_live_${crypto.randomBytes(18).toString("hex")}`;
  const keyPrefix = rawKey.slice(0, 18);
  const keyHash = crypto.createHash("sha256").update(rawKey).digest("hex");

  const inserted = await pool.query(
    `INSERT INTO user_api_keys (user_id, label, key_prefix, key_hash)
     VALUES ($1, $2, $3, $4)
     RETURNING id, label, key_prefix, created_at`,
    [userId, label, keyPrefix, keyHash],
  );

  await logAuditEvent(
    userId,
    "API_KEY_CREATED",
    "api_key",
    String(inserted.rows[0].id),
    req,
  );
  return res.status(201).json({ key: inserted.rows[0], rawKey });
});

dpdpRouter.delete("/api-keys/:id", async (req: Request, res: Response) => {
  const userId = req.user?.id;
  if (!userId)
    return res.status(401).json({ error: "Authentication required." });
  const id = parseInt(String(req.params.id || ""), 10);
  if (!Number.isFinite(id) || id <= 0)
    return res.status(400).json({ error: "Invalid key ID." });

  const del = await pool.query(
    `DELETE FROM user_api_keys WHERE id = $1 AND user_id = $2 RETURNING id`,
    [id, userId],
  );
  if (del.rows.length === 0)
    return res.status(404).json({ error: "API key not found." });
  await logAuditEvent(userId, "API_KEY_REVOKED", "api_key", String(id), req);
  return res.json({ deleted: true });
});

const ALLOWED_AUDIENCE_MODES = new Set([
  "first_time",
  "mf_migrator",
  "mature_investor",
  "mature_trader",
]);
const DEFAULT_EXIT_RULES = {
  maxPe: 60,
  minRoe: 5,
  maxWeightPct: 10,
  alertDigest: true,
};

dpdpRouter.get("/preferences", async (req: Request, res: Response) => {
  const userId = req.user?.id;
  if (!userId)
    return res.status(401).json({ error: "Authentication required." });
  const { rows } = await pool.query(
    `SELECT audience_mode, default_capital_inr, risk_per_trade_pct, max_position_pct, exit_rules, updated_at
     FROM user_preferences WHERE user_id = $1`,
    [userId],
  );
  const row = rows[0];
  return res.json({
    audienceMode: row?.audience_mode || "mature_investor",
    defaultCapitalInr: Number(row?.default_capital_inr ?? 500000),
    riskPerTradePct: Number(row?.risk_per_trade_pct ?? 1.0),
    maxPositionPct: Number(row?.max_position_pct ?? 5.0),
    exitRules: { ...DEFAULT_EXIT_RULES, ...(row?.exit_rules || {}) },
    updatedAt: row?.updated_at || null,
  });
});

dpdpRouter.put("/preferences", async (req: Request, res: Response) => {
  const userId = req.user?.id;
  if (!userId)
    return res.status(401).json({ error: "Authentication required." });

  const rawMode = String(req.body?.audienceMode || "mature_investor");
  const audienceMode = ALLOWED_AUDIENCE_MODES.has(rawMode)
    ? rawMode
    : "mature_investor";
  const capital = Math.min(
    1_000_000_000,
    Math.max(10_000, Number(req.body?.defaultCapitalInr) || 500_000),
  );
  const riskPct = Math.min(
    10,
    Math.max(0.1, Number(req.body?.riskPerTradePct) || 1.0),
  );
  const maxPosPct = Math.min(
    25,
    Math.max(1, Number(req.body?.maxPositionPct) || 5.0),
  );
  const rawExit =
    req.body?.exitRules && typeof req.body.exitRules === "object"
      ? req.body.exitRules
      : {};
  const exitRules = {
    maxPe: Math.min(200, Math.max(5, Number(rawExit.maxPe) || 60)),
    minRoe: Math.min(50, Math.max(-20, Number(rawExit.minRoe) || 5)),
    maxWeightPct: Math.min(50, Math.max(2, Number(rawExit.maxWeightPct) || 10)),
    alertDigest: rawExit.alertDigest !== false,
  };

  await pool.query(
    `INSERT INTO user_preferences (user_id, audience_mode, default_capital_inr, risk_per_trade_pct, max_position_pct, exit_rules, updated_at)
     VALUES ($1, $2, $3, $4, $5, $6::jsonb, NOW())
     ON CONFLICT (user_id) DO UPDATE SET
       audience_mode = EXCLUDED.audience_mode,
       default_capital_inr = EXCLUDED.default_capital_inr,
       risk_per_trade_pct = EXCLUDED.risk_per_trade_pct,
       max_position_pct = EXCLUDED.max_position_pct,
       exit_rules = EXCLUDED.exit_rules,
       updated_at = NOW()`,
    [
      userId,
      audienceMode,
      capital,
      riskPct,
      maxPosPct,
      JSON.stringify(exitRules),
    ],
  );

  await logAuditEvent(
    userId,
    "PREFERENCES_UPDATED",
    "user_preferences",
    String(userId),
    req,
    { audienceMode },
  );
  return res.json({
    ok: true,
    audienceMode,
    defaultCapitalInr: capital,
    riskPerTradePct: riskPct,
    maxPositionPct: maxPosPct,
    exitRules,
  });
});

dpdpRouter.post(
  "/notifications/evaluate-exit-rules",
  async (req: Request, res: Response) => {
    const userId = req.user?.id;
    if (!userId)
      return res.status(401).json({ error: "Authentication required." });

    const prefRes = await pool.query(
      `SELECT exit_rules FROM user_preferences WHERE user_id = $1`,
      [userId],
    );
    const rules = {
      ...DEFAULT_EXIT_RULES,
      ...(prefRes.rows[0]?.exit_rules || {}),
    };

    const holdingsRes = await pool.query(
      `SELECT c.symbol, c.name, c.current_price, mv.pe_ratio, mv.roe
     FROM watchlists w
     JOIN watchlist_items wi ON wi.watchlist_id = w.id
     JOIN companies c ON c.id = wi.company_id
     LEFT JOIN mv_company_ttm_ratios mv ON mv.company_id = c.id
     WHERE w.user_id = $1`,
      [userId],
    );

    let alertsCreated = 0;
    for (const row of holdingsRes.rows) {
      const roe = row.roe != null ? Number(row.roe) : null;
      const pe = row.pe_ratio != null ? Number(row.pe_ratio) : null;
      const breaches: string[] = [];
      if (roe !== null && roe < rules.minRoe)
        breaches.push(`ROE ${roe.toFixed(1)}% < ${rules.minRoe}%`);
      if (pe !== null && pe > rules.maxPe)
        breaches.push(`P/E ${pe.toFixed(1)} > ${rules.maxPe}`);

      if (breaches.length > 0) {
        await pool.query(
          `INSERT INTO user_notifications (user_id, title, body, href)
         VALUES ($1, $2, $3, $4)`,
          [
            userId,
            `Exit-Rule Watch: ${row.symbol}`,
            `${row.name} triggered ${breaches.join(" & ")}. Review thesis & position sizing.`,
            `/company/${row.symbol}`,
          ],
        );
        alertsCreated++;
      }
    }

    return res.json({ evaluatedCount: holdingsRes.rows.length, alertsCreated });
  },
);
