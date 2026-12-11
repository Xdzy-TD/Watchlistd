import crypto from 'node:crypto';
import type { Request, Response } from 'express';
import type { DatabaseSync } from 'node:sqlite';
import type { UserAccount } from '../src/types';

export const SESSION_COOKIE_NAME = 'watchlistd_session';
export const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const LOGIN_WINDOW_MS = 15 * 60 * 1000;
const MAX_LOGIN_ATTEMPTS = 5;
const RATING_WINDOW_MS = 60 * 1000;
const MAX_RATINGS_PER_MIN = 60;

const ratingWindows = new Map<number, number[]>();

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `scrypt:${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 3 || parts[0] !== 'scrypt') {
    return false;
  }
  const [, salt, hashHex] = parts;
  const derived = crypto.scryptSync(password, salt, 64);
  const storedBuf = Buffer.from(hashHex, 'hex');
  if (derived.length !== storedBuf.length) {
    return false;
  }
  return crypto.timingSafeEqual(derived, storedBuf);
}

export function sha256(value: string): string {
  return crypto.createHash('sha256').update(value).digest('hex');
}

export function generateToken(bytes = 32): string {
  return crypto.randomBytes(bytes).toString('hex');
}

export function timingSafeStringEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) {
    return false;
  }
  return crypto.timingSafeEqual(bufA, bufB);
}

export function getClientIp(req: Request): string {
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.length > 0) {
    return forwarded.split(',')[0].trim().slice(0, 64);
  }
  return (req.socket.remoteAddress ?? '127.0.0.1').slice(0, 64);
}

export function isLoginRateLimited(
  db: DatabaseSync,
  email: string,
  ip: string
): boolean {
  const since = Date.now() - LOGIN_WINDOW_MS;
  const row = db
    .prepare(
      `SELECT COUNT(*) AS cnt FROM login_attempts
       WHERE (email = ? OR ip = ?) AND attempted_at >= ?`
    )
    .get(email.toLowerCase(), ip, since) as { cnt: number };
  return row.cnt >= MAX_LOGIN_ATTEMPTS;
}

export function recordFailedLogin(
  db: DatabaseSync,
  email: string,
  ip: string
): void {
  db.prepare(
    'INSERT INTO login_attempts (email, ip, attempted_at) VALUES (?, ?, ?)'
  ).run(email.toLowerCase(), ip, Date.now());
}

export function clearFailedLogins(
  db: DatabaseSync,
  email: string,
  ip: string
): void {
  db.prepare('DELETE FROM login_attempts WHERE email = ? AND ip = ?').run(
    email.toLowerCase(),
    ip
  );
}

export function checkRatingRateLimit(userId: number): boolean {
  const now = Date.now();
  const timestamps = ratingWindows.get(userId) ?? [];
  const recent = timestamps.filter((t) => now - t < RATING_WINDOW_MS);
  if (recent.length >= MAX_RATINGS_PER_MIN) {
    ratingWindows.set(userId, recent);
    return false;
  }
  recent.push(now);
  ratingWindows.set(userId, recent);
  return true;
}

export function parseCookieHeader(
  cookieHeader: string | undefined
): Record<string, string> {
  const result: Record<string, string> = {};
  if (!cookieHeader) {
    return result;
  }
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (key) {
      result[key] = decodeURIComponent(val);
    }
  }
  return result;
}

export function isHttpsRequest(req: Request): boolean {
  return (
    req.secure ||
    req.headers['x-forwarded-proto'] === 'https'
  );
}

export function setSessionCookie(
  req: Request,
  res: Response,
  rawToken: string
): void {
  const maxAgeSec = Math.floor(SESSION_TTL_MS / 1000);
  const parts = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(rawToken)}`,
    'Path=/',
    'HttpOnly',
    `Max-Age=${maxAgeSec}`,
  ];
  if (isHttpsRequest(req)) {
    parts.push('Secure', 'SameSite=None', 'Partitioned');
  } else {
    parts.push('SameSite=Lax');
  }
  res.setHeader('Set-Cookie', parts.join('; '));
}

export function clearSessionCookie(req: Request, res: Response): void {
  const parts = [
    `${SESSION_COOKIE_NAME}=`,
    'Path=/',
    'HttpOnly',
    'Max-Age=0',
  ];
  if (isHttpsRequest(req)) {
    parts.push('Secure', 'SameSite=None', 'Partitioned');
  } else {
    parts.push('SameSite=Lax');
  }
  res.setHeader('Set-Cookie', parts.join('; '));
}

export interface SessionContext {
  user: UserAccount;
  csrfToken: string;
  tokenHash: string;
}

export function createSession(
  db: DatabaseSync,
  userId: number
): { rawToken: string; csrfToken: string } {
  const rawToken = generateToken(32);
  const tokenHash = sha256(rawToken);
  const csrfToken = generateToken(24);
  const now = Date.now();
  const expiresAt = now + SESSION_TTL_MS;

  db.prepare(
    `INSERT INTO sessions (token_hash, user_id, csrf_token, created_at, expires_at)
     VALUES (?, ?, ?, ?, ?)`
  ).run(tokenHash, userId, csrfToken, now, expiresAt);

  return { rawToken, csrfToken };
}

export function resolveSession(
  db: DatabaseSync,
  req: Request
): SessionContext | null {
  let rawToken: string | null = null;
  const authHeader = req.headers.authorization;
  if (typeof authHeader === 'string' && authHeader.startsWith('Bearer ')) {
    rawToken = authHeader.slice(7).trim();
  }
  if (!rawToken) {
    const cookies = parseCookieHeader(req.headers.cookie);
    if (cookies[SESSION_COOKIE_NAME]) {
      rawToken = cookies[SESSION_COOKIE_NAME];
    }
  }
  if (!rawToken) {
    return null;
  }

  const tokenHash = sha256(rawToken);
  const now = Date.now();

  const row = db
    .prepare(
      `SELECT
        s.token_hash,
        s.csrf_token,
        s.expires_at,
        u.id,
        u.email,
        u.display_name,
        u.email_verified_at,
        u.created_at,
        (SELECT COUNT(*) FROM ratings r WHERE r.user_id = u.id) AS ratings_count
      FROM sessions s
      INNER JOIN users u ON u.id = s.user_id
      WHERE s.token_hash = ? AND s.expires_at > ? AND u.deleted_at IS NULL`
    )
    .get(tokenHash, now) as
    | {
        token_hash: string;
        csrf_token: string;
        expires_at: number;
        id: number;
        email: string;
        display_name: string;
        email_verified_at: string | null;
        created_at: string;
        ratings_count: number;
      }
    | undefined;

  if (!row) {
    return null;
  }

  return {
    tokenHash: row.token_hash,
    csrfToken: row.csrf_token,
    user: {
      id: row.id,
      email: row.email,
      display_name: row.display_name,
      email_verified_at: row.email_verified_at,
      created_at: row.created_at,
      ratings_count: row.ratings_count,
    },
  };
}

export function verifyCsrf(req: Request, session: SessionContext): boolean {
  const headerToken = req.headers['x-csrf-token'];
  if (typeof headerToken !== 'string' || headerToken.length === 0) {
    return false;
  }
  return timingSafeStringEqual(headerToken, session.csrfToken);
}
