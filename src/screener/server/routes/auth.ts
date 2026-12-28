import { Router } from 'express';
import type { Request, Response } from 'express';
import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import { pool } from '../../db/pool.js';
import { cache } from '../../cache/redis.js';
import { getJwtSecret, logAuditEvent } from '../middleware.js';

function sha256Hex(value: string): string {
  return crypto.createHash('sha256').update(value).digest('hex');
}

function issueSessionToken(user: { id: number; email: string; tier: 'FREE' | 'PREMIUM' }, secret: string): string {
  return jwt.sign(
    { id: user.id, email: user.email, tier: user.tier, jti: crypto.randomUUID() },
    secret,
    { expiresIn: '7d' },
  );
}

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

// OTP and password-reset codes are stored hashed in Redis with TTL and atomic single-use consumption.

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
  const token = issueSessionToken(user, jwtSecret);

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

  const token = issueSessionToken(user, getJwtSecret());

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

// Logout & server-side JWT revocation (jti denylist in Redis)
authRouter.post('/logout', async (req: Request, res: Response) => {
  res.setHeader('Cache-Control', 'no-store');
  const authHeader = typeof req.headers.authorization === 'string' ? req.headers.authorization : '';
  const bearerToken = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  if (!bearerToken) {
    return res.status(401).json({ error: 'Authentication required to sign out.' });
  }
  let decoded: jwt.JwtPayload & { id?: number };
  try {
    decoded = jwt.verify(bearerToken, getJwtSecret()) as jwt.JwtPayload & { id?: number };
  } catch {
    return res.status(401).json({ error: 'Invalid or expired session token.' });
  }
  if (!decoded.jti || typeof decoded.exp !== 'number') {
    if (typeof decoded.id === 'number') {
      const revoked = await cache.revokeUserTokensBefore(decoded.id, Math.floor(Date.now() / 1000));
      if (!revoked) {
        return res.status(503).json({ error: 'Session revocation store temporarily unavailable.' });
      }
      await logAuditEvent(decoded.id, 'USER_LOGOUT', 'user', decoded.id.toString(), req);
      return res.json({ loggedOut: true });
    }
    return res.status(400).json({ error: 'Session token cannot be revoked.' });
  }
  const ttlSeconds = Math.max(1, decoded.exp - Math.floor(Date.now() / 1000));
  const revoked = await cache.revokeToken(decoded.jti, ttlSeconds);
  if (!revoked) {
    return res.status(503).json({ error: 'Session revocation store temporarily unavailable.' });
  }
  if (typeof decoded.id === 'number') {
    await logAuditEvent(decoded.id, 'USER_LOGOUT', 'user', decoded.id.toString(), req);
  }
  return res.json({ loggedOut: true });
});

// Request 6-digit OTP (5-min expiry, 45s cooldown, Redis-backed hashed code; no user enumeration)
authRouter.post('/otp/request', async (req: Request, res: Response) => {
  const { destination } = req.body || {};
  if (!destination || typeof destination !== 'string') {
    return res.status(400).json({ error: 'Valid email or phone destination is required.' });
  }
  const target = destination.toLowerCase().trim();
  if (target.includes('@') && isDisposableEmail(target)) {
    return res.status(400).json({ error: 'Disposable email domains are not permitted.' });
  }
  const code = String(crypto.randomInt(100000, 999999));
  const stored = await cache.storeVerificationCode('otp', sha256Hex(target), sha256Hex(code), 300, 45_000);
  if (stored === 'COOLDOWN') {
    return res.status(429).json({ error: 'Please wait before requesting another verification code.' });
  }
  if (stored === 'UNAVAILABLE') {
    return res.status(503).json({ error: 'Verification service temporarily unavailable.' });
  }
  return res.json({
    sent: true,
    expiresInSeconds: 300,
    ...(process.env.NODE_ENV !== 'production' ? { testOtp: code } : {}),
  });
});

// Verify 6-digit OTP (max 5 attempts, atomic Redis consumption)
authRouter.post('/otp/verify', async (req: Request, res: Response) => {
  const { destination, code } = req.body || {};
  if (!destination || typeof destination !== 'string' || !code || typeof code !== 'string') {
    return res.status(400).json({ error: 'Destination and 6-digit code are required.' });
  }
  const target = destination.toLowerCase().trim();
  const status = await cache.verifyAndConsumeCode('otp', sha256Hex(target), sha256Hex(code.trim()), 5);
  if (status === 'UNAVAILABLE') {
    return res.status(503).json({ error: 'Verification service temporarily unavailable.' });
  }
  if (status === 'TOO_MANY_ATTEMPTS') {
    return res.status(429).json({ error: 'Maximum verification attempts exceeded. Request a new code.' });
  }
  if (status !== 'VALID') {
    return res.status(400).json({ error: 'Verification code is invalid or expired.' });
  }
  return res.json({ verified: true, destination: target });
});

authRouter.post('/password-reset/request', async (req: Request, res: Response) => {
  const email = typeof req.body?.email === 'string' ? req.body.email.toLowerCase().trim() : '';
  if (!email || !email.includes('@')) {
    return res.status(400).json({ error: 'Valid email address is required.' });
  }
  const resendKey = process.env.RESEND_API_KEY?.trim();
  if (!resendKey) {
    return res.status(503).json({ error: 'Password recovery email delivery is not configured in this environment.' });
  }
  const targetHash = sha256Hex(email);
  const code = String(crypto.randomInt(100_000, 1_000_000));
  const stored = await cache.storeVerificationCode('reset', targetHash, sha256Hex(code), 15 * 60, 45_000);
  if (stored === 'COOLDOWN') {
    return res.status(429).json({ error: 'Please wait 45 seconds before requesting another reset code.' });
  }
  if (stored === 'UNAVAILABLE') {
    return res.status(503).json({ error: 'Password recovery store temporarily unavailable.' });
  }
  const userRes = await pool.query('SELECT id FROM users WHERE email = $1', [email]);
  if (userRes.rows.length > 0) {
    const from = process.env.RESEND_FROM_EMAIL?.trim() || 'Indiscreener <onboarding@resend.dev>';
    const r = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${resendKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from,
        to: [email],
        subject: 'Indiscreener Password Reset Code',
        text: `Your Indiscreener password reset code is: ${code}\n\nThis code expires in 15 minutes.`,
      }),
    }).catch(() => null);
    if (!r || !r.ok) {
      await cache.deleteVerificationCode('reset', targetHash);
      return res.status(502).json({ error: 'Could not deliver password reset email. Try again later.' });
    }
  }
  return res.json({ message: 'If an account matches that email, a 6-digit reset code has been sent.' });
});

authRouter.post('/password-reset/confirm', async (req: Request, res: Response) => {
  const email = typeof req.body?.email === 'string' ? req.body.email.toLowerCase().trim() : '';
  const code = typeof req.body?.code === 'string' ? req.body.code.trim() : '';
  const newPassword = typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';
  if (!email || !code || newPassword.length < 8) {
    return res.status(400).json({ error: 'Email, reset code, and a new password (min 8 chars) are required.' });
  }
  const status = await cache.verifyAndConsumeCode('reset', sha256Hex(email), sha256Hex(code), 5);
  if (status === 'UNAVAILABLE') {
    return res.status(503).json({ error: 'Password recovery store temporarily unavailable.' });
  }
  if (status === 'TOO_MANY_ATTEMPTS') {
    return res.status(429).json({ error: 'Too many invalid attempts. Request a new reset code.' });
  }
  if (status !== 'VALID') {
    return res.status(400).json({ error: 'Reset code is invalid or expired.' });
  }
  const passwordHash = hashPassword(newPassword);
  const updated = await pool.query<{ id: number }>(
    'UPDATE users SET password_hash = $1 WHERE email = $2 RETURNING id',
    [passwordHash, email],
  );
  if (updated.rows[0]) {
    await cache.revokeUserTokensBefore(updated.rows[0].id, Math.floor(Date.now() / 1000));
  }
  return res.json({ reset: true, message: 'Password updated. You can now sign in.' });
});
