import crypto from 'crypto';
import type { NextFunction, Request, Response } from 'express';
import { type EditorialPermission, type UserRole } from '../src/lib/constants';
import { db } from './db';
import { DESIGNATED_FOUNDER_EMAIL } from './founderPolicy';

export function getDesignatedFounderEmail(): string {
  return (process.env.FOUNDER_EMAIL || DESIGNATED_FOUNDER_EMAIL).trim().toLowerCase();
}

export interface AuthUser {
  id: number;
  email: string;
  fullName: string;
  role: UserRole;
  permissions: EditorialPermission[];
  affiliation: string;
  bio: string;
  photoFileId: string;
  status: string;
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthUser;
    }
  }
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, expectedHex] = parts;
  const derived = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(expectedHex, 'hex');
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

export function sha256(value: string): string {
  return crypto.createHash('sha256').update(value).digest('hex');
}

export function generateOpaqueToken(bytes = 32): string {
  return crypto.randomBytes(bytes).toString('hex');
}

export function generateSixDigitOtp(): string {
  const num = crypto.randomInt(100000, 1000000);
  return String(num);
}

export function createSession(userId: number): { token: string; expiresAt: string } {
  const token = generateOpaqueToken(32);
  const tokenHash = sha256(token);
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();

  db.prepare(
    'INSERT INTO sessions (user_id, token_hash, expires_at) VALUES (?, ?, ?)'
  ).run(userId, tokenHash, expiresAt);

  return { token, expiresAt };
}

export function revokeSessionByToken(token: string): void {
  const tokenHash = sha256(token);
  db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(tokenHash);
}

export function extractBearerToken(req: Request): string | null {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return null;
  const token = header.slice(7).trim();
  return token.length > 0 ? token : null;
}

export function mapUserRow(row: {
  id: number;
  email: string;
  full_name: string;
  role: string;
  permissions_json: string;
  affiliation: string;
  bio: string;
  photo_file_id?: string;
  status: string;
}): AuthUser {
  let permissions: EditorialPermission[] = [];
  try {
    permissions = JSON.parse(row.permissions_json || '[]');
  } catch {
    permissions = [];
  }
  return {
    id: row.id,
    email: row.email,
    fullName: row.full_name,
    role: row.role as UserRole,
    permissions,
    affiliation: row.affiliation || '',
    bio: row.bio || '',
    photoFileId: row.photo_file_id || '',
    status: row.status,
  };
}

export function authenticateOptional(req: Request, _res: Response, next: NextFunction): void {
  const token = extractBearerToken(req);
  if (!token) {
    next();
    return;
  }
  const tokenHash = sha256(token);
  const row = db
    .prepare(
      `SELECT u.id, u.email, u.full_name, u.role, u.permissions_json, u.affiliation, u.bio, u.photo_file_id, u.status, s.expires_at
       FROM sessions s
       JOIN users u ON u.id = s.user_id
       WHERE s.token_hash = ?`
    )
    .get(tokenHash) as
    | ({
        id: number;
        email: string;
        full_name: string;
        role: string;
        permissions_json: string;
        affiliation: string;
        bio: string;
        photo_file_id?: string;
        status: string;
        expires_at: string;
      })
    | undefined;

  if (row && row.status === 'active' && new Date(row.expires_at).getTime() > Date.now()) {
    // Strictly reject any Founder session whose email does not match the designated Founder email
    if (row.role === 'founder' && row.email.trim().toLowerCase() !== getDesignatedFounderEmail()) {
      next();
      return;
    }
    req.user = mapUserRow(row);
  }
  next();
}

export function requireAuth(req: Request, res: Response, next: NextFunction): void {
  authenticateOptional(req, res, () => {
    if (!req.user) {
      res.status(401).json({ error: 'Authentication required. Please sign in.' });
      return;
    }
    next();
  });
}

export function requireRoles(...allowedRoles: UserRole[]) {
  return (req: Request, res: Response, next: NextFunction): void => {
    requireAuth(req, res, () => {
      if (!req.user || !allowedRoles.includes(req.user.role)) {
        res.status(403).json({ error: 'Access denied. You do not have permission for this resource.' });
        return;
      }
      if (
        req.user.role === 'founder' &&
        req.user.email.trim().toLowerCase() !== getDesignatedFounderEmail()
      ) {
        res.status(403).json({ error: 'Access denied. Only the designated Founder may access this resource.' });
        return;
      }
      next();
    });
  };
}

// Simple in-memory sliding-window rate limiter
const rateBuckets = new Map<string, { count: number; resetAt: number }>();

export function rateLimit(keyPrefix: string, maxRequests: number, windowMs: number) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const ip = req.ip || req.socket.remoteAddress || 'unknown';
    const key = `${keyPrefix}:${ip}`;
    const now = Date.now();
    const existing = rateBuckets.get(key);

    if (!existing || existing.resetAt <= now) {
      rateBuckets.set(key, { count: 1, resetAt: now + windowMs });
      next();
      return;
    }

    if (existing.count >= maxRequests) {
      res.status(429).json({
        error: 'Too many requests. Please wait a moment before trying again.',
      });
      return;
    }

    existing.count += 1;
    next();
  };
}
