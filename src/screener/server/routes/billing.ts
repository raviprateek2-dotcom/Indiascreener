import { Router } from "express";
import type { Request, Response } from "express";
import crypto from "crypto";
import { pool } from "../../db/pool.js";
import { logAuditEvent } from "../middleware.js";

export const billingRouter = Router();

const PLANS = [
  {
    id: "pro_monthly",
    name: "Pro Research (Monthly)",
    amountPaise: 49900,
    currency: "INR",
    interval: "monthly",
  },
  {
    id: "pro_annual",
    name: "Pro Research (Annual)",
    amountPaise: 499900,
    currency: "INR",
    interval: "annual",
  },
  {
    id: "institutional_annual",
    name: "Institutional & Quant API",
    amountPaise: 1999900,
    currency: "INR",
    interval: "annual",
  },
];

function isRazorpayConfigured(): boolean {
  return Boolean(
    process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET,
  );
}

billingRouter.get("/config", (_req: Request, res: Response) => {
  return res.json({
    provider: "razorpay",
    enabled: isRazorpayConfigured(),
    keyId: process.env.RAZORPAY_KEY_ID || null,
    plans: PLANS,
  });
});

billingRouter.post("/checkout", async (req: Request, res: Response) => {
  const userId = req.user?.id;
  if (!userId)
    return res
      .status(401)
      .json({ error: "Sign in required to start checkout." });

  if (!isRazorpayConfigured()) {
    return res.status(503).json({
      error: "Online checkout is currently unavailable in this environment.",
    });
  }

  const planId = String(req.body?.planId || "pro_monthly");
  const plan = PLANS.find((p) => p.id === planId);
  if (!plan) return res.status(400).json({ error: "Invalid planId" });

  const auth = Buffer.from(
    `${process.env.RAZORPAY_KEY_ID}:${process.env.RAZORPAY_KEY_SECRET}`,
  ).toString("base64");
  const orderRes = await fetch("https://api.razorpay.com/v1/orders", {
    method: "POST",
    headers: {
      Authorization: `Basic ${auth}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      amount: plan.amountPaise,
      currency: plan.currency,
      receipt: `indis_${userId}_${Date.now()}`,
      notes: { userId: String(userId), planId: plan.id },
    }),
  });

  if (!orderRes.ok) {
    const errText = await orderRes.text();
    return res.status(502).json({
      error: "Razorpay order creation failed",
      detail: errText.slice(0, 200),
    });
  }

  const order = (await orderRes.json()) as { id?: string };
  await logAuditEvent(
    userId,
    "BILLING_ORDER_CREATED",
    "billing",
    String(order.id || plan.id),
    req,
  );
  return res.json({ order, keyId: process.env.RAZORPAY_KEY_ID, plan });
});

billingRouter.post("/verify", async (req: Request, res: Response) => {
  const userId = req.user?.id;
  if (!userId)
    return res.status(401).json({ error: "Authentication required." });

  const secret = process.env.RAZORPAY_KEY_SECRET;
  if (!secret)
    return res.status(503).json({ error: "Razorpay secret not configured." });

  const { razorpay_order_id, razorpay_payment_id, razorpay_signature } =
    req.body || {};
  if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
    return res
      .status(400)
      .json({ error: "Missing Razorpay verification fields." });
  }

  const expected = crypto
    .createHmac("sha256", secret)
    .update(`${razorpay_order_id}|${razorpay_payment_id}`)
    .digest("hex");

  if (
    !crypto.timingSafeEqual(
      Buffer.from(expected),
      Buffer.from(String(razorpay_signature)),
    )
  ) {
    return res.status(400).json({ error: "Invalid payment signature." });
  }

  await pool.query(`UPDATE users SET tier = 'PREMIUM' WHERE id = $1`, [userId]);
  await logAuditEvent(
    userId,
    "BILLING_UPGRADED_PREMIUM",
    "user",
    String(userId),
    req,
  );
  return res.json({ verified: true, tier: "PREMIUM" });
});

billingRouter.get("/status", async (req: Request, res: Response) => {
  const userId = req.user?.id;
  if (!userId)
    return res.status(401).json({ error: "Authentication required." });

  const userRes = await pool.query<{ tier: string; email: string }>(
    `SELECT tier, email FROM users WHERE id = $1`,
    [userId],
  );
  const user = userRes.rows[0];
  if (!user) return res.status(404).json({ error: "User not found." });

  const logsRes = await pool
    .query<{ action: string; resource_id: string; timestamp: string }>(
      `SELECT action, resource_id, timestamp::text
     FROM audit_logs
     WHERE user_id = $1 AND action LIKE 'BILLING_%'
     ORDER BY timestamp DESC
     LIMIT 10`,
      [userId],
    )
    .catch(() => ({ rows: [] }));

  const latest = logsRes.rows[0];
  const isPaid =
    user.tier === "PREMIUM" || user.tier === "PRO" || user.tier === "POWER";
  const cancelScheduled = latest?.action === "BILLING_CANCEL_SCHEDULED";

  return res.json({
    tier: user.tier,
    subscriptionStatus: isPaid
      ? cancelScheduled
        ? "CANCEL_AT_PERIOD_END"
        : "ACTIVE"
      : "FREE",
    cancelAtPeriodEnd: cancelScheduled,
    events: logsRes.rows,
  });
});

billingRouter.post("/cancel", async (req: Request, res: Response) => {
  const userId = req.user?.id;
  if (!userId)
    return res.status(401).json({ error: "Authentication required." });

  const ip = req.ip || req.socket.remoteAddress || "unknown";
  try {
    const inserted = await pool.query<{ timestamp: string }>(
      `INSERT INTO audit_logs (user_id, action, resource_type, resource_id, ip_address)
       VALUES ($1, 'BILLING_CANCEL_SCHEDULED', 'billing', $2, $3)
       RETURNING timestamp::text AS timestamp`,
      [userId, String(userId), ip],
    );
    if (!inserted.rows[0]) {
      return res
        .status(500)
        .json({ error: "Could not persist cancellation request." });
    }
    return res.json({
      ok: true,
      cancelAtPeriodEnd: true,
      recordedAt: inserted.rows[0].timestamp,
      message:
        "Cancellation scheduled for the end of the current billing period.",
    });
  } catch {
    return res
      .status(500)
      .json({ error: "Failed to persist billing cancellation. Please retry." });
  }
});

billingRouter.post("/webhook", async (req: Request, res: Response) => {
  const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET;
  const sig = String(req.headers["x-razorpay-signature"] || "");
  if (!webhookSecret || !sig) {
    return res.status(400).json({ error: "Webhook verification unavailable." });
  }
  const rawBody =
    typeof req.body === "string" ? req.body : JSON.stringify(req.body || {});
  const expected = crypto
    .createHmac("sha256", webhookSecret)
    .update(rawBody)
    .digest("hex");
  if (
    expected.length !== sig.length ||
    !crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(sig))
  ) {
    return res.status(400).json({ error: "Invalid webhook signature." });
  }

  const eventId = String(req.headers["x-razorpay-event-id"] || "");
  if (eventId) {
    const dup = await pool.query(
      `SELECT 1 FROM audit_logs WHERE resource_id = $1 AND action = 'BILLING_WEBHOOK_PROCESSED' LIMIT 1`,
      [eventId],
    );
    if (dup.rows.length > 0) return res.json({ ok: true, duplicate: true });
  }

  const payload =
    typeof req.body === "object" && req.body
      ? (req.body as Record<string, any>)
      : {};
  const eventType = String(payload.event || "");
  const notes =
    payload.payload?.subscription?.entity?.notes ||
    payload.payload?.payment?.entity?.notes ||
    {};
  const targetUserId = Number(notes.userId);

  if (Number.isInteger(targetUserId) && targetUserId > 0) {
    if (
      eventType === "subscription.activated" ||
      eventType === "subscription.charged"
    ) {
      await pool.query(`UPDATE users SET tier = 'PREMIUM' WHERE id = $1`, [
        targetUserId,
      ]);
    } else if (
      eventType === "subscription.cancelled" ||
      eventType === "refund.processed"
    ) {
      await pool.query(`UPDATE users SET tier = 'FREE' WHERE id = $1`, [
        targetUserId,
      ]);
    }
    if (eventId) {
      await logAuditEvent(
        targetUserId,
        "BILLING_WEBHOOK_PROCESSED",
        "billing",
        eventId,
        req,
      );
    }
  }
  return res.json({ ok: true, eventType });
});

billingRouter.post("/webhook", async (req: Request, res: Response) => {
  const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET;
  const sig = String(req.headers["x-razorpay-signature"] || "");
  if (!webhookSecret || !sig) {
    return res
      .status(400)
      .json({ error: "Missing webhook signature or secret." });
  }

  const expected = crypto
    .createHmac("sha256", webhookSecret)
    .update(JSON.stringify(req.body || {}))
    .digest("hex");

  if (!crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(sig))) {
    return res.status(400).json({ error: "Invalid webhook signature." });
  }

  const event = String(req.body?.event || "");
  const userIdRaw = req.body?.payload?.payment?.entity?.notes?.userId;
  const userId = parseInt(String(userIdRaw || ""), 10);
  if (event === "payment.captured" && Number.isFinite(userId) && userId > 0) {
    await pool.query(`UPDATE users SET tier = 'PREMIUM' WHERE id = $1`, [
      userId,
    ]);
  }
  return res.json({ received: true });
});
