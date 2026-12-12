import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import { OAuth2Client } from 'google-auth-library';
import { db } from '../database.ts';
import { provisionUserWorkspace } from './seedDocuments.ts';
import { type AuthUser, hashOpaqueToken } from '../middleware/authMiddleware.ts';

const BCRYPT_ROUNDS = 12;

export interface UserRow {
  id: number;
  full_name: string;
  email: string;
  password_hash: string | null;
  google_id: string | null;
  avatar_url: string | null;
  email_verified: number;
  created_at: string;
  updated_at: string;
}

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) && email.length <= 254;
}

export function validatePasswordStrength(password: string): { valid: boolean; error?: string } {
  if (typeof password !== 'string' || password.length < 8) {
    return { valid: false, error: 'Password must be at least 8 characters long.' };
  }
  if (password.length > 128) {
    return { valid: false, error: 'Password must not exceed 128 characters.' };
  }
  if (!/[A-Z]/.test(password)) {
    return { valid: false, error: 'Password must contain at least one uppercase letter.' };
  }
  if (!/[a-z]/.test(password)) {
    return { valid: false, error: 'Password must contain at least one lowercase letter.' };
  }
  if (!/[0-9]/.test(password)) {
    return { valid: false, error: 'Password must contain at least one number.' };
  }
  if (!/[^A-Za-z0-9]/.test(password)) {
    return { valid: false, error: 'Password must contain at least one special character.' };
  }
  return { valid: true };
}

export function toPublicAuthUser(row: UserRow): AuthUser {
  return {
    id: row.id,
    full_name: row.full_name,
    email: row.email,
    avatar_url: row.avatar_url,
    email_verified: row.email_verified,
    has_password: Boolean(row.password_hash),
    google_connected: Boolean(row.google_id),
    created_at: row.created_at,
  };
}

export function findUserByEmail(email: string): UserRow | undefined {
  return db
    .prepare('SELECT * FROM users WHERE LOWER(email) = LOWER(?)')
    .get(normalizeEmail(email)) as UserRow | undefined;
}

export function findUserById(id: number): UserRow | undefined {
  return db.prepare('SELECT * FROM users WHERE id = ?').get(id) as UserRow | undefined;
}

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, BCRYPT_ROUNDS);
}

export async function verifyPassword(password: string, passwordHash: string): Promise<boolean> {
  return bcrypt.compare(password, passwordHash);
}

export function createAuthToken(
  userId: number,
  purpose: 'verify_email' | 'reset_password' | 'oauth_handoff',
  ttlMs: number
): string {
  const now = new Date();
  const expiresAt = new Date(now.getTime() + ttlMs).toISOString();
  const rawToken = crypto.randomBytes(32).toString('hex');
  const tokenHash = hashOpaqueToken(rawToken);

  // Invalidate previous active tokens for the same user and purpose
  db.prepare(
    `UPDATE auth_tokens
     SET used_at = ?
     WHERE user_id = ? AND purpose = ? AND used_at IS NULL`
  ).run(now.toISOString(), userId, purpose);

  db.prepare(
    `INSERT INTO auth_tokens (user_id, token_hash, purpose, expires_at, created_at)
     VALUES (?, ?, ?, ?, ?)`
  ).run(userId, tokenHash, purpose, expiresAt, now.toISOString());

  return rawToken;
}

export function consumeAuthToken(
  rawToken: string,
  purpose: 'verify_email' | 'reset_password' | 'oauth_handoff'
): { valid: true; userId: number } | { valid: false; error: string } {
  const cleaned = rawToken.trim();
  if (!cleaned) {
    return { valid: false, error: 'Verification token is missing.' };
  }
  const tokenHash = hashOpaqueToken(cleaned);
  const row = db
    .prepare(
      `SELECT id, user_id, expires_at, used_at
       FROM auth_tokens
       WHERE token_hash = ? AND purpose = ?`
    )
    .get(tokenHash, purpose) as
    | { id: number; user_id: number; expires_at: string; used_at: string | null }
    | undefined;

  if (!row) {
    return { valid: false, error: 'This link is invalid or does not exist.' };
  }
  if (row.used_at) {
    return { valid: false, error: 'This link has already been used.' };
  }
  if (new Date(row.expires_at).getTime() <= Date.now()) {
    return { valid: false, error: 'This link has expired. Please request a new one.' };
  }

  db.prepare('UPDATE auth_tokens SET used_at = ? WHERE id = ?').run(new Date().toISOString(), row.id);
  return { valid: true, userId: row.user_id };
}

export function isGoogleOAuthConfigured(): boolean {
  return Boolean((process.env.GOOGLE_CLIENT_ID || '').trim() && (process.env.GOOGLE_CLIENT_SECRET || '').trim());
}

export function getGoogleClientConfig(): { clientId: string; clientSecret: string } | null {
  const clientId = (process.env.GOOGLE_CLIENT_ID || '').trim();
  const clientSecret = (process.env.GOOGLE_CLIENT_SECRET || '').trim();
  if (!clientId || !clientSecret) return null;
  return { clientId, clientSecret };
}

export async function verifyGoogleIdTokenAndUpsertUser(params: {
  idToken?: string;
  code?: string;
  redirectUri?: string;
}): Promise<UserRow> {
  const cfg = getGoogleClientConfig();
  const clientId = cfg?.clientId || (process.env.GOOGLE_CLIENT_ID || '').trim();
  if (!clientId) {
    throw new Error('Google Sign-In is not configured on the server (missing GOOGLE_CLIENT_ID).');
  }

  const client = new OAuth2Client(clientId, cfg?.clientSecret, params.redirectUri);

  let idToken = params.idToken;
  if (!idToken && params.code) {
    if (!cfg?.clientSecret) {
      throw new Error('Google OAuth client secret is not configured on the server.');
    }
    try {
      const { tokens } = await client.getToken({
        code: params.code,
        redirect_uri: params.redirectUri,
      });
      idToken = tokens.id_token || undefined;
    } catch (tokenErr: unknown) {
      const gErr = tokenErr as {
        message?: string;
        response?: { data?: { error?: string; error_description?: string } };
      };
      const googleCode = gErr?.response?.data?.error;
      const googleDesc = gErr?.response?.data?.error_description;
      console.error(
        '[authService] Google getToken failed:',
        googleCode ? `${googleCode}: ${googleDesc || gErr.message}` : tokenErr
      );
      if (googleCode === 'redirect_uri_mismatch') {
        throw new Error(
          `Google OAuth redirect_uri_mismatch for "${params.redirectUri}". Ensure this exact URL is listed under Authorized redirect URIs in Google Cloud Console.`
        );
      }
      throw new Error(
        googleDesc || googleCode || gErr?.message || 'Failed to exchange Google authorization code.'
      );
    }
  }

  if (!idToken) {
    throw new Error('Google did not return a verifiable ID token.');
  }

  const ticket = await client.verifyIdToken({
    idToken,
    audience: clientId,
  });

  const payload = ticket.getPayload();
  if (!payload || !payload.sub || !payload.email) {
    throw new Error('Google token verification failed: missing verified user claims.');
  }
  if (!payload.email_verified) {
    throw new Error('Your Google account email address is not verified.');
  }

  const googleId = payload.sub;
  const email = normalizeEmail(payload.email);
  const fullName = (payload.name || email.split('@')[0] || 'KnowSphere User').trim();
  const avatarUrl = payload.picture || null;
  const now = new Date().toISOString();

  // 1. Lookup by verified Google subject ID
  const byGoogle = db.prepare('SELECT * FROM users WHERE google_id = ?').get(googleId) as UserRow | undefined;
  if (byGoogle) {
    db.prepare(
      `UPDATE users
       SET full_name = COALESCE(NULLIF(full_name, ''), ?),
           avatar_url = COALESCE(?, avatar_url),
           email_verified = 1,
           updated_at = ?
       WHERE id = ?`
    ).run(fullName, avatarUrl, now, byGoogle.id);

    const refreshed = findUserById(byGoogle.id)!;
    provisionUserWorkspace(refreshed.id);
    return refreshed;
  }

  // 2. Prevent duplicate accounts: link existing verified-email account cleanly
  const byEmail = findUserByEmail(email);
  if (byEmail) {
    if (byEmail.google_id && byEmail.google_id !== googleId) {
      throw new Error('This email address is already linked to another Google account.');
    }
    db.prepare(
      `UPDATE users
       SET google_id = ?,
           avatar_url = COALESCE(?, avatar_url),
           full_name = COALESCE(NULLIF(full_name, ''), ?),
           email_verified = 1,
           updated_at = ?
       WHERE id = ?`
    ).run(googleId, avatarUrl, fullName, now, byEmail.id);

    const linked = findUserById(byEmail.id)!;
    provisionUserWorkspace(linked.id);
    return linked;
  }

  // 3. Create new verified Google user
  const insertInfo = db
    .prepare(
      `INSERT INTO users (full_name, email, password_hash, google_id, avatar_url, email_verified, created_at, updated_at)
       VALUES (?, ?, NULL, ?, ?, 1, ?, ?)`
    )
    .run(fullName, email, googleId, avatarUrl, now, now);

  const created = findUserById(Number(insertInfo.lastInsertRowid))!;
  provisionUserWorkspace(created.id);
  return created;
}
