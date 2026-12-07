import { Router } from 'express';
import type { Request, Response } from 'express';
import crypto from 'crypto';
import { pool } from '../../db/pool.js';
import { logAuditEvent } from '../middleware.js';

export const billingRouter = Router();

const PLANS = [
  { id: 'pro_monthly', name: 'Pro Research (Monthly)', amountPaise: 49900, currency: 'INR', interval: 'monthly' },
  { id: 'pro_annual', name: 'Pro Research (Annual)', amountPaise: 499900, currency: 'INR', interval: 'annual' },
  { id: 'institutional_annual', name: 'Institutional & Quant API', amountPaise: 1999900, currency: 'INR', interval: 'annual' },
];

function isRazorpayConfigured(): boolean {
  return Boolean(process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET);
}

billingRouter.get('/config', (_req: Request, res: Response) => {
  return res.json({
    provider: 'razorpay',
    enabled: isRazorpayConfigured(),
    keyId: process.env.RAZORPAY_KEY_ID || null,
    plans: PLANS,
  });
});

billingRouter.post('/checkout', async (req: Request, res: Response) => {
  const userId = req.user?.id;
  if (!userId) return res.status(401).json({ error: 'Sign in required to start checkout.' });

  if (!isRazorpayConfigured()) {
    return res.status(503).json({
      error: 'Billing gateway is in test mode (RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET not configured).',
    });
  }

  const planId = String(req.body?.planId || 'pro_monthly');
  const plan = PLANS.find((p) => p.id === planId);
  if (!plan) return res.status(400).json({ error: 'Invalid planId' });

  const auth = Buffer.from(`${process.env.RAZORPAY_KEY_ID}:${process.env.RAZORPAY_KEY_SECRET}`).toString('base64');
  const orderRes = await fetch('https://api.razorpay.com/v1/orders', {
    method: 'POST',
    headers: {
      Authorization: `Basic ${auth}`,
      'Content-Type': 'application/json',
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
    return res.status(502).json({ error: 'Razorpay order creation failed', detail: errText.slice(0, 200) });
  }

  const order = (await orderRes.json()) as { id?: string };
  await logAuditEvent(userId, 'BILLING_ORDER_CREATED', 'billing', String(order.id || plan.id), req);
  return res.json({ order, keyId: process.env.RAZORPAY_KEY_ID, plan });
});

billingRouter.post('/verify', async (req: Request, res: Response) => {
  const userId = req.user?.id;
  if (!userId) return res.status(401).json({ error: 'Authentication required.' });

  const secret = process.env.RAZORPAY_KEY_SECRET;
  if (!secret) return res.status(503).json({ error: 'Razorpay secret not configured.' });

  const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body || {};
  if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
    return res.status(400).json({ error: 'Missing Razorpay verification fields.' });
  }

  const expected = crypto
    .createHmac('sha256', secret)
    .update(`${razorpay_order_id}|${razorpay_payment_id}`)
    .digest('hex');

  if (!crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(String(razorpay_signature)))) {
    return res.status(400).json({ error: 'Invalid payment signature.' });
  }

  await pool.query(`UPDATE users SET tier = 'PREMIUM' WHERE id = $1`, [userId]);
  await logAuditEvent(userId, 'BILLING_UPGRADED_PREMIUM', 'user', String(userId), req);
  return res.json({ verified: true, tier: 'PREMIUM' });
});

billingRouter.post('/webhook', async (req: Request, res: Response) => {
  const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET;
  const sig = String(req.headers['x-razorpay-signature'] || '');
  if (!webhookSecret || !sig) {
    return res.status(400).json({ error: 'Missing webhook signature or secret.' });
  }

  const expected = crypto
    .createHmac('sha256', webhookSecret)
    .update(JSON.stringify(req.body || {}))
    .digest('hex');

  if (!crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(sig))) {
    return res.status(400).json({ error: 'Invalid webhook signature.' });
  }

  const event = String(req.body?.event || '');
  const userIdRaw = req.body?.payload?.payment?.entity?.notes?.userId;
  const userId = parseInt(String(userIdRaw || ''), 10);
  if (event === 'payment.captured' && Number.isFinite(userId) && userId > 0) {
    await pool.query(`UPDATE users SET tier = 'PREMIUM' WHERE id = $1`, [userId]);
  }
  return res.json({ received: true });
});
