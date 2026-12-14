import { Router } from 'express';
import type { Request, Response } from 'express';
import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import { pool } from '../../db/pool.js';
import { getJwtSecret, logAuditEvent } from '../middleware.js';

export const authRouter = Router();

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `scrypt$${salt}$${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  if (!storedHash || !storedHash.startsWith('scrypt$')) {
    return false;
  }
  const parts = storedHash.split('$');
  if (parts.length !== 3) return false;
  const [, salt, hashHex] = parts;
  if (!salt || !hashHex) return false;

  const derived = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(hashHex, 'hex');
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

const DISPOSABLE_DOMAINS = new Set([
  'mailinator.com',
  'tempmail.com',
  'guerrillamail.com',
  '10minutemail.com',
  'yopmail.com',
  'trashmail.com',
  'sharklasers.com',
]);

export function isDisposableEmail(email: string): boolean {
  const domain = email.toLowerCase().trim().split('@')[1] || '';
  return DISPOSABLE_DOMAINS.has(domain);
}

const otpStore = new Map<string, { code: string; expiresAt: number; attempts: number; lastSentAt: number }>();

// Register new FREE user
authRouter.post('/register', async (req: Request, res: Response) => {
  const { email, password, fullName } = req.body || {};
  if (!email || typeof email !== 'string' || !password || typeof password !== 'string' || password.length < 8) {
    return res.status(400).json({ error: 'Valid email and password (min 8 chars) are required.' });
  }

  const normalizedEmail = email.toLowerCase().trim();
  if (isDisposableEmail(normalizedEmail)) {
    return res.status(400).json({ error: 'Disposable email domains are not permitted.' });
  }
  const jwtSecret = getJwtSecret();
  const existing = await pool.query(`SELECT id FROM users WHERE email = $1`, [normalizedEmail]);
  if (existing.rows.length > 0) {
    return res.status(409).json({ error: 'An account with this email already exists.' });
  }

  const passwordHash = hashPassword(password);
  const inserted = await pool.query(
    `INSERT INTO users (email, password_hash, tier, full_name)
     VALUES ($1, $2, 'FREE', $3)
     RETURNING id, email, tier, full_name`,
    [normalizedEmail, passwordHash, typeof fullName === 'string' ? fullName.trim() : null]
  );

  const user = inserted.rows[0];
  const token = jwt.sign(
    { id: user.id, email: user.email, tier: user.tier },
    jwtSecret,
    { expiresIn: '7d' }
  );

  await logAuditEvent(user.id, 'USER_REGISTER', 'user', user.id.toString(), req);

  return res.status(201).json({
    token,
    user: {
      id: user.id,
      email: user.email,
      tier: user.tier,
      fullName: user.full_name,
    },
  });
});

// Login / Token issuance (requires valid email & password)
authRouter.post('/login', async (req: Request, res: Response) => {
  const { email, password } = req.body || {};
  if (!email || typeof email !== 'string' || !password || typeof password !== 'string') {
    return res.status(400).json({ error: 'Email and password are required.' });
  }

  const result = await pool.query(
    `SELECT id, email, password_hash, tier, full_name FROM users WHERE email = $1`,
    [email.toLowerCase().trim()]
  );

  if (result.rows.length === 0) {
    return res.status(401).json({ error: 'Invalid user credentials.' });
  }

  const user = result.rows[0];
  if (!verifyPassword(password, user.password_hash)) {
    await logAuditEvent(user.id, 'USER_LOGIN_FAILED', 'user', user.id.toString(), req);
    return res.status(401).json({ error: 'Invalid user credentials.' });
  }

  const token = jwt.sign(
    { id: user.id, email: user.email, tier: user.tier },
    getJwtSecret(),
    { expiresIn: '7d' }
  );

  await logAuditEvent(user.id, 'USER_LOGIN', 'user', user.id.toString(), req);

  return res.json({
    token,
    user: {
      id: user.id,
      email: user.email,
      tier: user.tier,
      fullName: user.full_name,
    },
  });
});

// Current User Profile
authRouter.get('/me', (req: Request, res: Response) => {
  if (!req.user) {
    return res.status(401).json({ error: 'Unauthorized.' });
  }
  return res.json({ user: req.user });
});

// Request 6-digit OTP (5-min expiry, 45s cooldown, test-mode only; no user enumeration)
authRouter.post('/otp/request', (req: Request, res: Response) => {
  const { destination } = req.body || {};
  if (!destination || typeof destination !== 'string') {
    return res.status(400).json({ error: 'Valid email or phone destination is required.' });
  }
  const target = destination.toLowerCase().trim();
  if (target.includes('@') && isDisposableEmail(target)) {
    return res.status(400).json({ error: 'Disposable email domains are not permitted.' });
  }
  const now = Date.now();
  const existing = otpStore.get(target);
  if (existing && now - existing.lastSentAt < 45_000) {
    return res.status(429).json({ error: 'Please wait before requesting another verification code.' });
  }
  const code = String(crypto.randomInt(100000, 999999));
  otpStore.set(target, { code, expiresAt: now + 5 * 60 * 1000, attempts: 0, lastSentAt: now });
  return res.json({
    sent: true,
    expiresInSeconds: 300,
    ...(process.env.NODE_ENV !== 'production' ? { testOtp: code } : {}),
  });
});

// Verify 6-digit OTP (max 5 attempts)
authRouter.post('/otp/verify', (req: Request, res: Response) => {
  const { destination, code } = req.body || {};
  if (!destination || typeof destination !== 'string' || !code || typeof code !== 'string') {
    return res.status(400).json({ error: 'Destination and 6-digit code are required.' });
  }
  const target = destination.toLowerCase().trim();
  const entry = otpStore.get(target);
  if (!entry || Date.now() > entry.expiresAt) {
    otpStore.delete(target);
    return res.status(400).json({ error: 'Verification code is invalid or expired.' });
  }
  if (entry.attempts >= 5) {
    otpStore.delete(target);
    return res.status(429).json({ error: 'Maximum verification attempts exceeded. Request a new code.' });
  }
  entry.attempts++;
  if (entry.code !== code.trim()) {
    return res.status(400).json({ error: 'Verification code is invalid or expired.' });
  }
  otpStore.delete(target);
  return res.json({ verified: true, destination: target });
});
