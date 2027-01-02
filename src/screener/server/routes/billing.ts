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
    typeof razorpay_signature !== "string" ||
    !/^[a-f0-9]{64}$/.test(razorpay_signature) ||
    !crypto.timingSafeEqual(
      Buffer.from(expected),
      Buffer.from(razorpay_signature),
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

  // Audit entries are evidence of a request, not of a provider agreement
  // or period end. Old "scheduled" entries also lack confirmation.
  const [logsRes, requested] = await Promise.all([
    pool.query<{ action: string; resource_id: string; timestamp: string }>(
      `SELECT action, resource_id, timestamp::text
       FROM audit_logs WHERE user_id=$1 AND action LIKE 'BILLING_%'
       ORDER BY timestamp DESC,id DESC LIMIT 10`,
      [userId],
    ),
    pool.query<{ timestamp: string }>(
      `SELECT timestamp::text FROM audit_logs WHERE user_id=$1
       AND action IN ('BILLING_CANCEL_REQUESTED','BILLING_CANCEL_SCHEDULED')
       ORDER BY timestamp DESC,id DESC LIMIT 1`,
      [userId],
    ),
  ]);

  const isPaid = paidTier(user.tier);
  const cancellation = isPaid ? requested.rows[0] : undefined;
  return res.json({
    tier: user.tier,
    subscriptionStatus: !isPaid
      ? "FREE"
      : cancellation
        ? "CANCELLATION_REQUESTED"
        : "PAID_ACCESS_UNVERIFIED",
    cancellationRequested: Boolean(cancellation),
    cancellationRequestedAt: cancellation?.timestamp ?? null,
    cancelAtPeriodEnd: false,
    periodEndsAt: null,
    providerConfirmed: false,
    events: logsRes.rows,
  });
});

function paidTier(tier: string): boolean {
  return ["PREMIUM", "PRO", "POWER"].includes(tier);
}

billingRouter.post("/cancel", async (req: Request, res: Response) => {
  res.set("Cache-Control", "no-store");
  const userId = req.user?.id;
  if (!userId || req.authMethod !== "session")
    return res.status(401).json({ error: "An account session is required." });

  // Public checkout currently creates one-off orders, not durable provider
  // subscription identities and paid-through dates. Never infer a recurring
  // mandate, expiry or downgrade from an audit log timestamp.
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const user = (
      await client.query<{ tier: string }>(
        "SELECT tier FROM users WHERE id=$1 FOR UPDATE",
        [userId],
      )
    ).rows[0];
    if (!user) {
      await client.query("ROLLBACK");
      return res.status(404).json({ error: "User not found." });
    }
    if (!paidTier(user.tier)) {
      await client.query("ROLLBACK");
      return res
        .status(409)
        .json({
          error: "No paid access is recorded for this account.",
          cancelAtPeriodEnd: false,
        });
    }
    // The user row lock serializes retries. Historical false promises are
    // not proof of provider confirmation, but a new strict request can be
    // recorded and re-read even if unrelated audit events intervene.
    const prior = (
      await client.query<{ timestamp: string }>(
        `SELECT timestamp::text FROM audit_logs WHERE user_id=$1
       AND action='BILLING_CANCEL_REQUESTED'
       ORDER BY timestamp DESC,id DESC LIMIT 1`,
        [userId],
      )
    ).rows[0];
    const recorded =
      prior ??
      (
        await client.query<{ timestamp: string }>(
          `INSERT INTO audit_logs (user_id,action,resource_type,resource_id,metadata)
       VALUES ($1,'BILLING_CANCEL_REQUESTED','billing',$2,$3::jsonb)
       RETURNING timestamp::text AS timestamp`,
          [
            userId,
            String(userId),
            JSON.stringify({ providerConfirmed: false, periodEndsAt: null }),
          ],
        )
      ).rows[0];
    if (!recorded) throw new Error("Cancellation request not recorded");
    await client.query("COMMIT");
    return res.status(202).json({
      ok: true,
      cancellationRequested: true,
      cancelAtPeriodEnd: false,
      providerConfirmed: false,
      periodEndsAt: null,
      recordedAt: recorded.timestamp,
      message:
        "Cancellation request recorded. Provider cancellation and the end of paid access are not yet confirmed.",
    });
  } catch {
    await client.query("ROLLBACK").catch(() => {});
    return res
      .status(500)
      .json({
        error: "Failed to persist billing cancellation request. Please retry.",
      });
  } finally {
    client.release();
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
