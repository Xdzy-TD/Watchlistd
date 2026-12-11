import crypto from 'node:crypto';
import type { Request, Response } from 'express';
import { adminAuth } from '../lib/firebase-admin.ts';
import {
  getOrCreateFirebaseUser,
  resolveSessionByHashPg,
} from '../db/repository.ts';
import type { UserAccount } from '../types.ts';

export const SESSION_COOKIE_NAME = 'watchlistd_session';
export const SESSION_TTL_MS = 14 * 24 * 60 * 60 * 1000;

export interface AuthContext {
  user: UserAccount;
  viaFirebase: boolean;
  csrfToken: string | null;
  tokenHash: string | null;
}

export function sha256(value: string): string {
  return crypto.createHash('sha256').update(value).digest('hex');
}

export function timingSafeStringEqual(a: string, b: string): boolean {
  const hashA = crypto.createHash('sha256').update(a).digest();
  const hashB = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

export function generateToken(bytes = 32): string {
  return crypto.randomBytes(bytes).toString('hex');
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `scrypt:${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string | null): boolean {
  if (!storedHash) return false;
  const parts = storedHash.split(':');
  if (parts.length !== 3 || parts[0] !== 'scrypt') return false;
  const [, salt, originalHex] = parts;
  const derived = crypto.scryptSync(password, salt, 64);
  const original = Buffer.from(originalHex, 'hex');
  if (derived.length !== original.length) return false;
  return crypto.timingSafeEqual(derived, original);
}

export function parseCookies(cookieHeader: string | undefined): Record<string, string> {
  const result: Record<string, string> = {};
  if (!cookieHeader) return result;
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx <= 0) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    result[key] = decodeURIComponent(val);
  }
  return result;
}

export function setSessionCookie(req: Request, res: Response, rawToken: string): void {
  const proto = String(req.headers['x-forwarded-proto'] || req.protocol || 'http');
  const isSecure = proto.includes('https');
  const maxAge = Math.floor(SESSION_TTL_MS / 1000);
  const attrs = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(rawToken)}`,
    'Path=/',
    'HttpOnly',
    `Max-Age=${maxAge}`,
  ];
  if (isSecure) {
    attrs.push('Secure', 'SameSite=None', 'Partitioned');
  } else {
    attrs.push('SameSite=Lax');
  }
  res.setHeader('Set-Cookie', attrs.join('; '));
}

export function clearSessionCookie(req: Request, res: Response): void {
  const proto = String(req.headers['x-forwarded-proto'] || req.protocol || 'http');
  const isSecure = proto.includes('https');
  const attrs = [
    `${SESSION_COOKIE_NAME}=`,
    'Path=/',
    'HttpOnly',
    'Max-Age=0',
  ];
  if (isSecure) {
    attrs.push('Secure', 'SameSite=None', 'Partitioned');
  } else {
    attrs.push('SameSite=Lax');
  }
  res.setHeader('Set-Cookie', attrs.join('; '));
}

export function getClientIp(req: Request): string {
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.length > 0) {
    return forwarded.split(',')[0].trim();
  }
  return req.socket.remoteAddress || 'unknown';
}

export function verifyCsrfForAuth(req: Request, auth: AuthContext): boolean {
  if (auth.viaFirebase) {
    return true;
  }
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    return true;
  }
  const headerToken = req.headers['x-csrf-token'];
  const xRequestedWith = req.headers['x-requested-with'];
  if (
    typeof headerToken === 'string' &&
    auth.csrfToken &&
    headerToken.length === auth.csrfToken.length
  ) {
    return crypto.timingSafeEqual(
      Buffer.from(headerToken),
      Buffer.from(auth.csrfToken)
    );
  }
  return typeof xRequestedWith === 'string' && xRequestedWith === 'watchlistd';
}

export async function resolveAuthContext(
  req: Request
): Promise<AuthContext | null> {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const token = authHeader.slice('Bearer '.length).trim();
    if (token) {
      // JWT tokens contain two dots; try Firebase Admin verification first.
      if (token.split('.').length === 3) {
        try {
          const decoded = await adminAuth.verifyIdToken(token);
          const email = decoded.email ?? `${decoded.uid}@firebase.local`;
          const displayName =
            decoded.name ??
            (decoded.email ? decoded.email.split('@')[0] : 'Member');
          const user = await getOrCreateFirebaseUser(
            decoded.uid,
            email,
            displayName
          );
          return {
            user,
            viaFirebase: true,
            csrfToken: null,
            tokenHash: null,
          };
        } catch (err) {
          console.error('Firebase ID token verification failed:', err);
          return null;
        }
      }

      // Fallback to opaque session token in Cloud SQL sessions table.
      const session = await resolveSessionByHashPg(sha256(token));
      if (session) {
        return {
          user: session.user,
          viaFirebase: false,
          csrfToken: session.csrfToken,
          tokenHash: session.tokenHash,
        };
      }
    }
  }

  const cookies = parseCookies(req.headers.cookie);
  const cookieToken = cookies[SESSION_COOKIE_NAME];
  if (cookieToken) {
    const session = await resolveSessionByHashPg(sha256(cookieToken));
    if (session) {
      return {
        user: session.user,
        viaFirebase: false,
        csrfToken: session.csrfToken,
        tokenHash: session.tokenHash,
      };
    }
  }

  return null;
}

const ratingRateBuckets = new Map<number, number[]>();

export function checkRatingRateLimit(userId: number): boolean {
  const now = Date.now();
  const windowMs = 60 * 1000;
  const maxRequests = 40;
  const timestamps = (ratingRateBuckets.get(userId) ?? []).filter(
    (t) => now - t < windowMs
  );
  if (timestamps.length >= maxRequests) {
    ratingRateBuckets.set(userId, timestamps);
    return false;
  }
  timestamps.push(now);
  ratingRateBuckets.set(userId, timestamps);
  return true;
}
