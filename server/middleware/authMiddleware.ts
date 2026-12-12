import crypto from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import { db } from '../database.ts';

export const SESSION_COOKIE_NAME = 'ks_session';
export const SHORT_SESSION_MS = 24 * 60 * 60 * 1000; // 24 hours
export const REMEMBER_SESSION_MS = 30 * 24 * 60 * 60 * 1000; // 30 days

// Server-side secret for signing transient OAuth state; reads process.env with ephemeral fallback
const RUNTIME_SIGNING_SECRET = process.env.AUTH_SESSION_SECRET || crypto.randomBytes(32).toString('hex');

export interface AuthUser {
  id: number;
  full_name: string;
  email: string;
  avatar_url: string | null;
  email_verified: number;
  has_password: boolean;
  google_connected: boolean;
  created_at: string;
}

export interface AuthenticatedRequest extends Request {
  user?: AuthUser;
  sessionTokenHash?: string;
}

export function hashOpaqueToken(rawToken: string): string {
  return crypto.createHash('sha256').update(rawToken).digest('hex');
}

export function signStatePayload(payload: Record<string, unknown>): string {
  const json = Buffer.from(JSON.stringify(payload), 'utf-8').toString('base64url');
  const sig = crypto.createHmac('sha256', RUNTIME_SIGNING_SECRET).update(json).digest('base64url');
  return `${json}.${sig}`;
}

export function verifyStatePayload<T extends Record<string, unknown>>(state: string): T | null {
  const parts = state.split('.');
  if (parts.length !== 2) return null;
  const [json, sig] = parts;
  const expected = crypto.createHmac('sha256', RUNTIME_SIGNING_SECRET).update(json).digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expected);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }
  try {
    const decoded = JSON.parse(Buffer.from(json, 'base64url').toString('utf-8')) as T;
    if (typeof decoded.exp === 'number' && Date.now() > decoded.exp) {
      return null;
    }
    return decoded;
  } catch {
    return null;
  }
}

export function normalizeOriginUrl(raw?: string | null): string | null {
  const trimmed = (raw || '').trim();
  if (!trimmed || trimmed === 'MY_APP_URL' || !/^https?:\/\//i.test(trimmed)) {
    return null;
  }
  try {
    return new URL(trimmed).origin;
  } catch {
    return null;
  }
}

export function getBackendBaseUrl(req: Request): string {
  const protoHeader = (req.headers['x-forwarded-proto'] as string | undefined)?.split(',')[0]?.trim();
  const proto = protoHeader || req.protocol || 'http';
  const rawHost = ((req.headers['x-forwarded-host'] as string | undefined) || req.get('host') || '')
    .split(',')[0]
    .trim();

  // When running on AI Studio / Cloud Run (*.run.app), always use that exact host for callbacks
  if (rawHost && /\.run\.app(?::\d+)?$/i.test(rawHost)) {
    return `https://${rawHost}`;
  }

  const envAppUrl = normalizeOriginUrl(process.env.APP_URL);
  const isLocalHost = !rawHost || /^(localhost|127\.0\.0\.1)(:\d+)?$/i.test(rawHost);
  if (isLocalHost) {
    if (envAppUrl) {
      try {
        if (/\.run\.app$/i.test(new URL(envAppUrl).hostname)) {
          return envAppUrl;
        }
      } catch {
        // ignore invalid APP_URL
      }
    }
    if (rawHost) {
      return `${proto}://${rawHost}`;
    }
  }

  const configured = normalizeOriginUrl(process.env.BACKEND_URL) || envAppUrl;
  if (configured) {
    return configured;
  }

  return `${proto}://${rawHost || 'localhost:3000'}`;
}

export function getRequestBaseUrl(req: Request): string {
  return getBackendBaseUrl(req);
}

export function getConfiguredOriginsList(): string[] {
  const rawValues = [
    process.env.FRONTEND_URL,
    process.env.BACKEND_URL,
    process.env.APP_URL,
    ...(process.env.CORS_ORIGIN || '').split(','),
    ...(process.env.CORS_ORIGINS || '').split(','),
  ];

  const origins = new Set<string>();
  for (const val of rawValues) {
    const normalized = normalizeOriginUrl(val);
    if (normalized) {
      origins.add(normalized);
    }
  }

  if (process.env.NODE_ENV !== 'production') {
    origins.add('http://localhost:3000');
    origins.add('http://127.0.0.1:3000');
    origins.add('http://localhost:5173');
    origins.add('http://127.0.0.1:5173');
  }

  return Array.from(origins);
}

export function isOriginAllowed(origin: string, req?: Request): boolean {
  const normalizedOrigin = normalizeOriginUrl(origin);
  if (!normalizedOrigin) return false;

  const allowed = getConfiguredOriginsList();
  if (allowed.includes(normalizedOrigin)) {
    return true;
  }

  // Same-origin as incoming backend request (e.g. AI Studio preview or custom reverse proxy)
  if (req && normalizedOrigin === getBackendBaseUrl(req)) {
    return true;
  }

  // Allow Netlify deploy/branch previews matching configured Netlify site hostname
  const frontendOrigin = normalizeOriginUrl(process.env.FRONTEND_URL);
  if (frontendOrigin) {
    try {
      const feHost = new URL(frontendOrigin).hostname.toLowerCase();
      const reqHost = new URL(normalizedOrigin).hostname.toLowerCase();
      if (feHost.endsWith('.netlify.app') && reqHost.endsWith(`--${feHost}`) && normalizedOrigin.startsWith('https://')) {
        return true;
      }
    } catch {
      // ignore invalid URL
    }
  }

  if (process.env.ALLOW_NETLIFY_PREVIEWS === 'true') {
    try {
      const reqHost = new URL(normalizedOrigin).hostname.toLowerCase();
      if (reqHost.endsWith('.netlify.app') && normalizedOrigin.startsWith('https://')) {
        return true;
      }
    } catch {
      // ignore
    }
  }

  // When no FRONTEND_URL/CORS_ORIGIN has been configured yet in dev or preview, allow localhost
  try {
    const host = new URL(normalizedOrigin).hostname.toLowerCase();
    if (host === 'localhost' || host === '127.0.0.1') {
      return process.env.NODE_ENV !== 'production';
    }
  } catch {
    return false;
  }

  return false;
}

export function getFrontendBaseUrl(req: Request): string {
  const backendBase = getBackendBaseUrl(req);
  const isAiStudioOrLocal =
    /\.run\.app$/i.test(new URL(backendBase).hostname) ||
    /^(localhost|127\.0\.0\.1)$/i.test(new URL(backendBase).hostname);

  if (isAiStudioOrLocal) {
    const originHeader = req.headers.origin;
    if (typeof originHeader === 'string' && isOriginAllowed(originHeader, req)) {
      return normalizeOriginUrl(originHeader) || backendBase;
    }
    return backendBase;
  }

  const configured = normalizeOriginUrl(process.env.FRONTEND_URL);
  if (configured) {
    return configured;
  }

  const originHeader = req.headers.origin;
  if (typeof originHeader === 'string' && isOriginAllowed(originHeader, req)) {
    return normalizeOriginUrl(originHeader) || backendBase;
  }

  const refererHeader = req.headers.referer;
  if (typeof refererHeader === 'string') {
    const refOrigin = normalizeOriginUrl(refererHeader);
    if (refOrigin && isOriginAllowed(refOrigin, req)) {
      return refOrigin;
    }
  }

  return normalizeOriginUrl(process.env.APP_URL) || backendBase;
}

export function corsMiddleware(req: Request, res: Response, next: NextFunction): void {
  const origin = req.headers.origin;
  if (typeof origin === 'string' && origin.trim()) {
    if (isOriginAllowed(origin, req)) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Vary', 'Origin');
      res.setHeader('Access-Control-Allow-Credentials', 'true');
      res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PUT,PATCH,DELETE,OPTIONS');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type,Authorization,X-Requested-With');
      res.setHeader('Access-Control-Max-Age', '86400');

      if (req.method.toUpperCase() === 'OPTIONS') {
        res.status(204).end();
        return;
      }
    } else if (req.method.toUpperCase() === 'OPTIONS') {
      console.warn(`[cors] Blocked OPTIONS preflight from disallowed origin: ${origin}`);
      res.status(403).json({
        error: `CORS blocked request from origin "${origin}". Add it to FRONTEND_URL or CORS_ORIGIN on the backend.`,
      });
      return;
    }
  } else if (req.method.toUpperCase() === 'OPTIONS') {
    res.status(204).end();
    return;
  }

  next();
}

export function isHttpsRequest(req: Request): boolean {
  const proto = (req.headers['x-forwarded-proto'] as string | undefined)?.split(',')[0]?.trim().toLowerCase();
  if (proto === 'https') return true;
  if (req.secure) return true;
  const host = (req.get('host') || '').toLowerCase();
  if (host.startsWith('localhost') || host.startsWith('127.0.0.1')) {
    return false;
  }
  const anyHttpsConfig = [process.env.BACKEND_URL, process.env.FRONTEND_URL, process.env.APP_URL].some((u) =>
    (u || '').trim().toLowerCase().startsWith('https://')
  );
  if (anyHttpsConfig || process.env.NODE_ENV === 'production') {
    return true;
  }
  return false;
}

export function setSessionCookie(req: Request, res: Response, rawToken: string, rememberMe: boolean): void {
  const maxAgeSec = Math.floor((rememberMe ? REMEMBER_SESSION_MS : SHORT_SESSION_MS) / 1000);
  const https = isHttpsRequest(req);
  const parts = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(rawToken)}`,
    'Path=/',
    `Max-Age=${maxAgeSec}`,
    'HttpOnly',
  ];
  if (https) {
    parts.push('Secure', 'SameSite=None', 'Partitioned');
  } else {
    parts.push('SameSite=Lax');
  }
  res.setHeader('Set-Cookie', parts.join('; '));
}

export function clearSessionCookie(req: Request, res: Response): void {
  const https = isHttpsRequest(req);
  const parts = [
    `${SESSION_COOKIE_NAME}=`,
    'Path=/',
    'Max-Age=0',
    'HttpOnly',
  ];
  if (https) {
    parts.push('Secure', 'SameSite=None', 'Partitioned');
  } else {
    parts.push('SameSite=Lax');
  }
  res.setHeader('Set-Cookie', parts.join('; '));
}

export function createSessionForUser(req: Request, res: Response, userId: number, rememberMe: boolean): string {
  const rawToken = crypto.randomBytes(32).toString('hex');
  const tokenHash = hashOpaqueToken(rawToken);
  const now = new Date();
  const expiresAt = new Date(now.getTime() + (rememberMe ? REMEMBER_SESSION_MS : SHORT_SESSION_MS)).toISOString();

  db.prepare(
    `INSERT INTO sessions (user_id, token_hash, remember_me, expires_at, created_at)
     VALUES (?, ?, ?, ?, ?)`
  ).run(userId, tokenHash, rememberMe ? 1 : 0, expiresAt, now.toISOString());

  setSessionCookie(req, res, rawToken, rememberMe);
  return rawToken;
}

export function extractAuthUserFromRequest(req: Request): { user: AuthUser; tokenHash: string } | null {
  const rawCookieToken = req.cookies?.[SESSION_COOKIE_NAME] as string | undefined;
  const authHeader = req.headers.authorization;
  const bearerToken = authHeader?.startsWith('Bearer ') ? authHeader.slice(7).trim() : undefined;
  const rawToken = rawCookieToken || bearerToken;
  if (!rawToken) return null;

  const tokenHash = hashOpaqueToken(rawToken);
  const row = db
    .prepare(
      `SELECT u.id, u.full_name, u.email, u.avatar_url, u.email_verified, u.password_hash, u.google_id, u.created_at,
              s.expires_at
       FROM sessions s
       JOIN users u ON u.id = s.user_id
       WHERE s.token_hash = ?`
    )
    .get(tokenHash) as
    | {
        id: number;
        full_name: string;
        email: string;
        avatar_url: string | null;
        email_verified: number;
        password_hash: string | null;
        google_id: string | null;
        created_at: string;
        expires_at: string;
      }
    | undefined;

  if (!row) return null;
  if (new Date(row.expires_at).getTime() <= Date.now()) {
    db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(tokenHash);
    return null;
  }

  return {
    tokenHash,
    user: {
      id: row.id,
      full_name: row.full_name,
      email: row.email,
      avatar_url: row.avatar_url,
      email_verified: row.email_verified,
      has_password: Boolean(row.password_hash),
      google_connected: Boolean(row.google_id),
      created_at: row.created_at,
    },
  };
}

export function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  const extracted = extractAuthUserFromRequest(req);
  if (!extracted) {
    res.status(401).json({ error: 'Authentication required. Please sign in to continue.' });
    return;
  }
  req.user = extracted.user;
  req.sessionTokenHash = extracted.tokenHash;
  next();
}

// Verify Origin/Host or X-Requested-With on cookie-authenticated state-changing requests
export function verifyCsrfProtection(req: Request, res: Response, next: NextFunction): void {
  const method = req.method.toUpperCase();
  if (method === 'GET' || method === 'HEAD' || method === 'OPTIONS') {
    next();
    return;
  }

  // Exempt if explicit custom header is present AND browser origin (if supplied) is allowed
  if (req.headers['x-requested-with'] === 'KnowSphere3D') {
    const originHeader = req.headers.origin;
    if (!originHeader || isOriginAllowed(originHeader, req)) {
      next();
      return;
    }
    res.status(403).json({ error: `Cross-origin request blocked from "${originHeader}".` });
    return;
  }

  const origin = req.headers.origin;
  const referer = req.headers.referer;
  const expectedHosts = new Set<string>();

  const hostHeader = ((req.headers['x-forwarded-host'] as string | undefined) || req.get('host') || '')
    .split(',')[0]
    .trim()
    .toLowerCase();
  if (hostHeader) expectedHosts.add(hostHeader);

  for (const allowedOrigin of getConfiguredOriginsList()) {
    try {
      expectedHosts.add(new URL(allowedOrigin).host.toLowerCase());
    } catch {
      // ignore invalid URL
    }
  }

  if (origin) {
    try {
      const originHost = new URL(origin).host.toLowerCase();
      if (expectedHosts.has(originHost) || isOriginAllowed(origin, req)) {
        next();
        return;
      }
      res.status(403).json({ error: 'Cross-origin request blocked.' });
      return;
    } catch {
      res.status(403).json({ error: 'Invalid request origin.' });
      return;
    }
  }

  if (referer) {
    try {
      const refUrl = new URL(referer);
      if (expectedHosts.has(refUrl.host.toLowerCase()) || isOriginAllowed(refUrl.origin, req)) {
        next();
        return;
      }
      res.status(403).json({ error: 'Cross-origin referer blocked.' });
      return;
    } catch {
      res.status(403).json({ error: 'Invalid referer header.' });
      return;
    }
  }

  // Allow non-browser API clients (e.g. curl) without browser Origin/Referer headers
  next();
}

// Sliding-window rate limiter for auth routes (brute-force protection)
interface RateBucket {
  timestamps: number[];
}
const rateBuckets = new Map<string, RateBucket>();

export function createRateLimiter(options: {
  windowMs: number;
  maxRequests: number;
  keyPrefix: string;
  includeEmailInKey?: boolean;
}) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const ip =
      ((req.headers['x-forwarded-for'] as string | undefined)?.split(',')[0] || req.ip || 'unknown').trim();
    const emailPart =
      options.includeEmailInKey && typeof req.body?.email === 'string'
        ? `:${req.body.email.trim().toLowerCase()}`
        : '';
    const key = `${options.keyPrefix}:${ip}${emailPart}`;
    const now = Date.now();
    const cutoff = now - options.windowMs;

    const existing = rateBuckets.get(key) || { timestamps: [] };
    existing.timestamps = existing.timestamps.filter((t) => t > cutoff);

    if (existing.timestamps.length >= options.maxRequests) {
      const oldest = existing.timestamps[0];
      const retryAfterSec = Math.max(1, Math.ceil((oldest + options.windowMs - now) / 1000));
      res.setHeader('Retry-After', String(retryAfterSec));
      res.status(429).json({
        error: `Too many authentication attempts. Please try again in ${Math.ceil(retryAfterSec / 60)} minute(s).`,
      });
      return;
    }

    existing.timestamps.push(now);
    rateBuckets.set(key, existing);
    next();
  };
}
