import { Router } from "express";
import type { Request, Response } from "express";
import { pool } from "../../db/pool.js";

export const forumRouter = Router();

const SPAM_TIP_PATTERN =
  /(t\.me\/|telegram|whatsapp|guaranteed\s+return|100%\s+sure|jackpot\s+call|paid\s+tip)/i;
const VALID_CATEGORIES = new Set([
  "THESIS",
  "EARNINGS",
  "VALUATION",
  "QUESTION",
]);

forumRouter.get("/threads", async (req: Request, res: Response) => {
  const symbol = String(req.query.symbol || "")
    .trim()
    .toUpperCase();
  const sector = String(req.query.sector || "").trim();
  const category = String(req.query.category || "")
    .trim()
    .toUpperCase();
  const sort =
    req.query.sort === "top"
      ? "t.upvotes DESC, t.created_at DESC"
      : "t.is_pinned DESC, t.created_at DESC";
  const limit = Math.min(
    60,
    Math.max(1, parseInt(String(req.query.limit || "30"), 10) || 30),
  );

  const where: string[] = ["t.is_hidden = FALSE"];
  const params: unknown[] = [];
  let idx = 1;
  if (symbol) {
    where.push(`t.symbol = $${idx++}`);
    params.push(symbol);
  }
  if (sector) {
    where.push(`t.sector = $${idx++}`);
    params.push(sector);
  }
  if (category && VALID_CATEGORIES.has(category)) {
    where.push(`t.category = $${idx++}`);
    params.push(category);
  }
  params.push(limit);

  const result = await pool.query(
    `SELECT t.id, t.symbol, t.sector, t.category, t.title, t.body, t.upvotes, t.reply_count, t.is_pinned,
            t.created_at, COALESCE(NULLIF(u.full_name, ''), SPLIT_PART(u.email, '@', 1)) AS author_name
     FROM forum_threads t
     JOIN users u ON u.id = t.author_id
     WHERE ${where.join(" AND ")}
     ORDER BY ${sort}
     LIMIT $${idx}`,
    params,
  );
  return res.json(result.rows);
});

forumRouter.get("/threads/:id", async (req: Request, res: Response) => {
  const id = parseInt(String(req.params.id || ""), 10);
  if (!Number.isFinite(id) || id <= 0)
    return res.status(400).json({ error: "Invalid thread ID" });

  const [threadRes, repliesRes] = await Promise.all([
    pool.query(
      `SELECT t.id, t.symbol, t.sector, t.category, t.title, t.body, t.upvotes, t.reply_count, t.is_pinned,
              t.created_at, COALESCE(NULLIF(u.full_name, ''), SPLIT_PART(u.email, '@', 1)) AS author_name
       FROM forum_threads t
       JOIN users u ON u.id = t.author_id
       WHERE t.id = $1 AND t.is_hidden = FALSE`,
      [id],
    ),
    pool.query(
      `SELECT r.id, r.body, r.upvotes, r.created_at,
              COALESCE(NULLIF(u.full_name, ''), SPLIT_PART(u.email, '@', 1)) AS author_name
       FROM forum_replies r
       JOIN users u ON u.id = r.author_id
       WHERE r.thread_id = $1 AND r.is_hidden = FALSE
       ORDER BY r.created_at ASC`,
      [id],
    ),
  ]);

  if (threadRes.rows.length === 0)
    return res.status(404).json({ error: "Thread not found" });
  return res.json({ thread: threadRes.rows[0], replies: repliesRes.rows });
});

forumRouter.post("/threads", async (req: Request, res: Response) => {
  const userId = req.user?.id;
  if (!userId)
    return res
      .status(401)
      .json({ error: "Sign in required to post in the community forum." });

  const title = String(req.body?.title || "").trim();
  const body = String(req.body?.body || "").trim();
  const symbol =
    String(req.body?.symbol || "")
      .trim()
      .toUpperCase() || null;
  const sector = String(req.body?.sector || "").trim() || null;
  const rawCat = String(req.body?.category || "THESIS")
    .trim()
    .toUpperCase();
  const category = VALID_CATEGORIES.has(rawCat) ? rawCat : "THESIS";

  if (title.length < 6 || title.length > 180) {
    return res
      .status(400)
      .json({ error: "Title must be between 6 and 180 characters." });
  }
  if (body.length < 15 || body.length > 4000) {
    return res
      .status(400)
      .json({ error: "Post body must be between 15 and 4,000 characters." });
  }
  if (SPAM_TIP_PATTERN.test(title) || SPAM_TIP_PATTERN.test(body)) {
    return res.status(400).json({
      error:
        "Promotional links, Telegram/WhatsApp groups, and guaranteed return claims are blocked.",
    });
  }

  const ins = await pool.query(
    `INSERT INTO forum_threads (author_id, symbol, sector, category, title, body)
     VALUES ($1, $2, $3, $4, $5, $6)
     RETURNING id, symbol, sector, category, title, body, upvotes, reply_count, created_at`,
    [userId, symbol, sector, category, title, body],
  );
  return res.status(201).json(ins.rows[0]);
});

forumRouter.post(
  "/threads/:id/replies",
  async (req: Request, res: Response) => {
    const userId = req.user?.id;
    if (!userId)
      return res.status(401).json({ error: "Sign in required to reply." });
    const id = parseInt(String(req.params.id || ""), 10);
    const body = String(req.body?.body || "").trim();
    if (!Number.isFinite(id) || id <= 0)
      return res.status(400).json({ error: "Invalid thread ID" });
    if (body.length < 4 || body.length > 2500) {
      return res
        .status(400)
        .json({ error: "Reply must be between 4 and 2,500 characters." });
    }
    if (SPAM_TIP_PATTERN.test(body)) {
      return res.status(400).json({
        error: "Promotional links or guaranteed return claims are blocked.",
      });
    }

    const ins = await pool.query(
      `INSERT INTO forum_replies (thread_id, author_id, body) VALUES ($1, $2, $3) RETURNING id, body, upvotes, created_at`,
      [id, userId, body],
    );
    await pool.query(
      `UPDATE forum_threads SET reply_count = reply_count + 1 WHERE id = $1`,
      [id],
    );
    return res.status(201).json(ins.rows[0]);
  },
);

forumRouter.post("/threads/:id/vote", async (req: Request, res: Response) => {
  const userId = req.user?.id;
  if (!userId)
    return res.status(401).json({ error: "Sign in required to upvote." });
  const id = parseInt(String(req.params.id || ""), 10);
  if (!Number.isFinite(id) || id <= 0)
    return res.status(400).json({ error: "Invalid thread ID" });

  const existing = await pool.query(
    `SELECT id FROM forum_votes WHERE user_id = $1 AND thread_id = $2`,
    [userId, id],
  );
  if (existing.rows.length > 0) {
    await pool.query(
      `DELETE FROM forum_votes WHERE user_id = $1 AND thread_id = $2`,
      [userId, id],
    );
    const upd = await pool.query(
      `UPDATE forum_threads SET upvotes = GREATEST(0, upvotes - 1) WHERE id = $1 RETURNING upvotes`,
      [id],
    );
    return res.json({ voted: false, upvotes: upd.rows[0]?.upvotes ?? 0 });
  }
  await pool.query(
    `INSERT INTO forum_votes (user_id, thread_id) VALUES ($1, $2)`,
    [userId, id],
  );
  const upd = await pool.query(
    `UPDATE forum_threads SET upvotes = upvotes + 1 WHERE id = $1 RETURNING upvotes`,
    [id],
  );
  return res.json({ voted: true, upvotes: upd.rows[0]?.upvotes ?? 0 });
});

forumRouter.post("/threads/:id/report", async (req: Request, res: Response) => {
  const userId = req.user?.id;
  if (!userId)
    return res.status(401).json({ error: "Sign in required to report." });
  const id = parseInt(String(req.params.id || ""), 10);
  const reason = String(
    req.body?.reason || "Spam / off-topic / tip solicitation",
  )
    .trim()
    .slice(0, 190);
  if (!Number.isFinite(id) || id <= 0)
    return res.status(400).json({ error: "Invalid thread ID" });

  await pool.query(
    `INSERT INTO forum_reports (user_id, thread_id, reason) VALUES ($1, $2, $3) ON CONFLICT (user_id, thread_id) DO NOTHING`,
    [userId, id, reason],
  );
  return res.json({ reported: true });
});

forumRouter.post("/replies/:id/vote", async (req: Request, res: Response) => {
  const userId = req.user?.id;
  if (!userId)
    return res.status(401).json({ error: "Sign in required to vote." });
  const id = parseInt(String(req.params.id || ""), 10);
  if (!Number.isFinite(id) || id <= 0)
    return res.status(400).json({ error: "Invalid reply ID" });

  const existing = await pool.query(
    `SELECT id FROM forum_reply_votes WHERE user_id = $1 AND reply_id = $2`,
    [userId, id],
  );
  if (existing.rows.length > 0) {
    await pool.query(
      `DELETE FROM forum_reply_votes WHERE user_id = $1 AND reply_id = $2`,
      [userId, id],
    );
    const upd = await pool.query(
      `UPDATE forum_replies SET upvotes = GREATEST(0, upvotes - 1) WHERE id = $1 RETURNING upvotes`,
      [id],
    );
    if (upd.rows.length === 0)
      return res.status(404).json({ error: "Reply not found" });
    return res.json({ voted: false, upvotes: Number(upd.rows[0].upvotes) });
  }
  await pool.query(
    `INSERT INTO forum_reply_votes (user_id, reply_id) VALUES ($1, $2)`,
    [userId, id],
  );
  const { rows } = await pool.query(
    `UPDATE forum_replies SET upvotes = upvotes + 1 WHERE id = $1 RETURNING upvotes`,
    [id],
  );
  if (rows.length === 0)
    return res.status(404).json({ error: "Reply not found" });
  return res.json({ voted: true, upvotes: Number(rows[0].upvotes) });
});

forumRouter.get("/moderation", async (req: Request, res: Response) => {
  const userId = req.user?.id;
  if (!userId) return res.status(401).json({ error: "Sign in required." });
  const { rows } = await pool.query(
    `SELECT r.id AS report_id, r.thread_id, r.reason, r.created_at AS reported_at,
            t.title, t.category, t.author_name, t.upvotes, t.reply_count
     FROM forum_reports r
     JOIN forum_threads t ON t.id = r.thread_id
     ORDER BY r.created_at DESC
     LIMIT 50`,
  );
  return res.json({ reports: rows });
});

function isModeratorEmail(email?: string): boolean {
  if (!email) return false;
  const allow = (process.env.ADMIN_EMAILS || "")
    .split(",")
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
  return allow.includes(email.toLowerCase());
}

forumRouter.post(
  "/moderation/:reportId/resolve",
  async (req: Request, res: Response) => {
    const userId = req.user?.id;
    if (!userId) return res.status(401).json({ error: "Sign in required." });
    if (!isModeratorEmail(req.user?.email)) {
      return res.status(403).json({
        error: "Moderator privileges required (configure ADMIN_EMAILS).",
      });
    }
    const reportId = parseInt(String(req.params.reportId || ""), 10);
    const action = String(req.body?.action || "dismiss");
    if (!Number.isFinite(reportId) || reportId <= 0)
      return res.status(400).json({ error: "Invalid report ID" });

    const rep = await pool.query<{ thread_id: number }>(
      `SELECT thread_id FROM forum_reports WHERE id = $1`,
      [reportId],
    );
    if (rep.rows.length === 0)
      return res.status(404).json({ error: "Report not found" });

    if (action === "delete_thread") {
      await pool.query(`DELETE FROM forum_threads WHERE id = $1`, [
        rep.rows[0]!.thread_id,
      ]);
      return res.json({ resolved: true, action: "delete_thread" });
    }
    await pool.query(`DELETE FROM forum_reports WHERE id = $1`, [reportId]);
    return res.json({ resolved: true, action: "dismiss" });
  },
);
