import crypto from 'node:crypto';
import type { Request, Response, NextFunction } from 'express';
import { db, uid } from './db.ts';

const TOKEN_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');
const SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 7; // 7 days

export interface AuthenticatedUser {
  id: string;
  email: string;
  fullName: string;
  avatarUrl: string;
  roleTitle: string;
  emailVerified: boolean;
  createdAt: string;
  sessionId: string;
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthenticatedUser;
    }
  }
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const parts = stored.split(':');
  if (parts.length !== 2) return false;
  const [salt, expectedHex] = parts;
  const derived = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(expectedHex, 'hex');
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

function hashToken(token: string): string {
  return crypto.createHmac('sha256', TOKEN_SECRET).update(token).digest('hex');
}

export function createUserSession(userId: string, deviceLabel = 'Web Browser'): { token: string; sessionId: string; expiresAt: string } {
  const rawToken = `sl_${crypto.randomBytes(32).toString('base64url')}`;
  const tokenHash = hashToken(rawToken);
  const sessionId = uid();
  const now = new Date();
  const expires = new Date(now.getTime() + SESSION_TTL_MS);

  db.prepare(`
    INSERT INTO user_sessions (id, user_id, token_hash, device_label, created_at, last_active_at, expires_at, revoked)
    VALUES (?, ?, ?, ?, ?, ?, ?, 0)
  `).run(sessionId, userId, tokenHash, deviceLabel.slice(0, 80), now.toISOString(), now.toISOString(), expires.toISOString());

  return { token: rawToken, sessionId, expiresAt: expires.toISOString() };
}

export function revokeSessionByToken(token: string): void {
  const tokenHash = hashToken(token);
  db.prepare(`UPDATE user_sessions SET revoked = 1 WHERE token_hash = ?`).run(tokenHash);
}

export function requireAuth(req: Request, res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentication required. Please sign in.' });
    return;
  }

  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) {
    res.status(401).json({ error: 'Missing bearer token.' });
    return;
  }

  const tokenHash = hashToken(token);
  const row = db.prepare(`
    SELECT
      s.id AS session_id,
      s.expires_at AS expires_at,
      s.revoked AS revoked,
      u.id AS user_id,
      u.email AS email,
      u.full_name AS full_name,
      u.avatar_url AS avatar_url,
      u.role_title AS role_title,
      u.email_verified AS email_verified,
      u.created_at AS created_at
    FROM user_sessions s
    JOIN users u ON u.id = s.user_id
    WHERE s.token_hash = ?
  `).get(tokenHash) as Record<string, unknown> | undefined;

  if (!row || row.revoked === 1) {
    res.status(401).json({ error: 'Session is invalid or has been revoked.' });
    return;
  }

  if (new Date(String(row.expires_at)).getTime() < Date.now()) {
    db.prepare(`UPDATE user_sessions SET revoked = 1 WHERE id = ?`).run(String(row.session_id));
    res.status(401).json({ error: 'Session expired. Please sign in again.' });
    return;
  }

  db.prepare(`UPDATE user_sessions SET last_active_at = ? WHERE id = ?`).run(
    new Date().toISOString(),
    String(row.session_id)
  );

  req.user = {
    id: String(row.user_id),
    email: String(row.email),
    fullName: String(row.full_name),
    avatarUrl: String(row.avatar_url),
    roleTitle: String(row.role_title),
    emailVerified: Boolean(row.email_verified),
    createdAt: String(row.created_at),
    sessionId: String(row.session_id),
  };

  next();
}

// Simple in-memory sliding-window rate limiter for sensitive endpoints
const rateBuckets = new Map<string, { count: number; resetAt: number }>();

export function rateLimit(maxRequests: number, windowMs: number) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const key = `${req.ip || 'local'}:${req.path}`;
    const now = Date.now();
    const bucket = rateBuckets.get(key);

    if (!bucket || now > bucket.resetAt) {
      rateBuckets.set(key, { count: 1, resetAt: now + windowMs });
      next();
      return;
    }

    if (bucket.count >= maxRequests) {
      res.status(429).json({ error: 'Too many requests. Please wait a moment and try again.' });
      return;
    }

    bucket.count += 1;
    next();
  };
}
