import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import jwt from 'jsonwebtoken';
import type { Request, Response, NextFunction } from 'express';
import { getPool } from './db.ts';
import {
  hasPermission,
  normalizePermissions,
  type StaffPermissionKey,
  type StaffPermissions,
} from '../shared/permissions.ts';

function resolveFallbackSecret(): string {
  const secretFile = path.join(os.tmpdir(), 'pczone_store_dev_jwt_secret');
  try {
    if (fs.existsSync(secretFile)) {
      const existing = fs.readFileSync(secretFile, 'utf8').trim();
      if (existing.length >= 32) return existing;
    }
    const created = crypto.randomBytes(32).toString('hex');
    fs.writeFileSync(secretFile, created, { mode: 0o600 });
    return created;
  } catch {
    return crypto.randomBytes(32).toString('hex');
  }
}

const EPHEMERAL_FALLBACK_SECRET = resolveFallbackSecret();

function getJwtSecret(): string {
  const envSecret = process.env.JWT_SECRET?.trim();
  if (envSecret && envSecret.length >= 16) return envSecret;
  return EPHEMERAL_FALLBACK_SECRET;
}

export type UserRole = 'customer' | 'staff' | 'admin';

export interface AuthTokenPayload {
  userId: number;
  email: string;
  role: UserRole;
  name: string;
  permissions?: StaffPermissions;
}

export interface AuthenticatedRequest extends Request {
  authUser?: AuthTokenPayload;
}

export function signAuthToken(payload: AuthTokenPayload): string {
  return jwt.sign(payload, getJwtSecret(), { expiresIn: '7d' });
}

export function verifyAuthToken(token: string): AuthTokenPayload | null {
  try {
    const decoded = jwt.verify(token, getJwtSecret()) as AuthTokenPayload;
    if (!decoded || typeof decoded.userId !== 'number') return null;
    return decoded;
  } catch {
    return null;
  }
}

export function parseCookieHeader(cookieHeader: string | undefined): Record<string, string> {
  const result: Record<string, string> = {};
  if (!cookieHeader) return result;
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx <= 0) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    try {
      result[key] = decodeURIComponent(val);
    } catch {
      result[key] = val;
    }
  }
  return result;
}

export function setAuthCookie(req: Request, res: Response, token: string): void {
  const isHttps =
    req.secure ||
    req.headers['x-forwarded-proto'] === 'https' ||
    (process.env.APP_URL || '').startsWith('https://');

  const parts = [
    `betar_token=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    'Max-Age=604800',
  ];

  if (isHttps) {
    parts.push('Secure', 'SameSite=None', 'Partitioned');
  } else {
    parts.push('SameSite=Lax');
  }

  res.setHeader('Set-Cookie', parts.join('; '));
}

export function clearAuthCookie(req: Request, res: Response): void {
  const isHttps =
    req.secure ||
    req.headers['x-forwarded-proto'] === 'https' ||
    (process.env.APP_URL || '').startsWith('https://');

  const parts = ['betar_token=', 'Path=/', 'HttpOnly', 'Max-Age=0'];
  if (isHttps) {
    parts.push('Secure', 'SameSite=None', 'Partitioned');
  } else {
    parts.push('SameSite=Lax');
  }
  res.setHeader('Set-Cookie', parts.join('; '));
}

function isSameOriginMutationSafe(req: Request): boolean {
  const method = req.method.toUpperCase();
  if (method === 'GET' || method === 'HEAD' || method === 'OPTIONS') return true;
  if (req.headers.authorization?.startsWith('Bearer ')) return true;
  if (req.headers['x-requested-with'] === 'XMLHttpRequest') return true;

  const origin = req.headers.origin;
  if (!origin) return true;
  const host = (req.headers['x-forwarded-host'] || req.headers.host || '').toString().split(',')[0].trim();
  if (!host) return false;
  try {
    const parsedOrigin = new URL(origin);
    return parsedOrigin.host === host;
  } catch {
    return false;
  }
}

export function attachAuthUser(
  req: AuthenticatedRequest,
  _res: Response,
  next: NextFunction
): void {
  const authHeader = req.headers.authorization;
  let token: string | undefined;

  if (authHeader && authHeader.startsWith('Bearer ')) {
    token = authHeader.slice(7).trim();
  } else if (isSameOriginMutationSafe(req)) {
    const cookies = parseCookieHeader(req.headers.cookie);
    token = cookies.betar_token;
  }

  if (token) {
    const payload = verifyAuthToken(token);
    if (payload) {
      req.authUser = payload;
    }
  }
  next();
}

async function loadActiveUser(
  req: AuthenticatedRequest,
  res: Response
): Promise<{
  id: number;
  role: UserRole;
  is_active: boolean;
  name: string;
  permissions: StaffPermissions;
} | null> {
  if (!req.authUser) {
    res.status(401).json({ error: 'Authentication required' });
    return null;
  }
  try {
    const pool = getPool();
    const result = await pool.query<{
      id: number;
      role: UserRole;
      is_active: boolean;
      name: string;
      permissions: string;
    }>('SELECT id, role, is_active, name, permissions FROM users WHERE id = $1', [req.authUser.userId]);

    if (result.rows.length === 0) {
      res.status(401).json({ error: 'Account no longer exists' });
      return null;
    }

    const dbUser = result.rows[0];
    if (dbUser.is_active === false) {
      res.status(403).json({ error: 'Account is suspended. Please contact an administrator.' });
      return null;
    }

    const normalizedPerms = normalizePermissions(dbUser.permissions, dbUser.role);
    req.authUser.role = dbUser.role;
    req.authUser.name = dbUser.name;
    req.authUser.permissions = normalizedPerms;
    return {
      id: dbUser.id,
      role: dbUser.role,
      is_active: dbUser.is_active,
      name: dbUser.name,
      permissions: normalizedPerms,
    };
  } catch (error) {
    console.error('Auth verification error:', error);
    res.status(500).json({ error: 'Authentication verification failed' });
    return null;
  }
}

export async function requireAuth(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  const dbUser = await loadActiveUser(req, res);
  if (!dbUser) return;
  next();
}

export async function requireAdmin(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  const dbUser = await loadActiveUser(req, res);
  if (!dbUser) return;
  if (dbUser.role !== 'admin') {
    res.status(403).json({ error: 'Admin access required' });
    return;
  }
  next();
}

export async function requireStaffOrAdmin(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  const dbUser = await loadActiveUser(req, res);
  if (!dbUser) return;
  if (dbUser.role !== 'admin' && dbUser.role !== 'staff') {
    res.status(403).json({ error: 'Admin or staff access required' });
    return;
  }
  next();
}

export function requirePermission(permission: StaffPermissionKey) {
  return async (
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    const dbUser = await loadActiveUser(req, res);
    if (!dbUser) return;
    if (!hasPermission(dbUser, permission)) {
      res.status(403).json({
        error: `Permission denied: ${permission}`,
        errorAr: 'ليس لديك الصلاحية اللازمة لتنفيذ هذا الإجراء.',
      });
      return;
    }
    next();
  };
}
