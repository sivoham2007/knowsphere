import crypto from 'node:crypto';
import { Router } from 'express';
import type { Request, Response } from 'express';
import { OAuth2Client } from 'google-auth-library';
import { db } from '../database.ts';
import {
  type AuthenticatedRequest,
  clearSessionCookie,
  createRateLimiter,
  createSessionForUser,
  extractAuthUserFromRequest,
  getBackendBaseUrl,
  getFrontendBaseUrl,
  isOriginAllowed,
  normalizeOriginUrl,
  signStatePayload,
  verifyStatePayload,
} from '../middleware/authMiddleware.ts';
import {
  consumeAuthToken,
  createAuthToken,
  findUserByEmail,
  findUserById,
  getGoogleClientConfig,
  hashPassword,
  isGoogleOAuthConfigured,
  isValidEmail,
  normalizeEmail,
  toPublicAuthUser,
  validatePasswordStrength,
  verifyGoogleIdTokenAndUpsertUser,
  verifyPassword,
} from '../services/authService.ts';
import {
  isSmtpConfigured,
  sendPasswordResetEmail,
  sendVerificationEmail,
  SmtpNotConfiguredError,
} from '../services/mailService.ts';
import { provisionUserWorkspace } from '../services/seedDocuments.ts';

export const authRouter = Router();

const loginRateLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  maxRequests: 10,
  keyPrefix: 'login',
  includeEmailInKey: true,
});

const authActionRateLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  maxRequests: 8,
  keyPrefix: 'auth_action',
});

// Public capability status (never leaks secrets)
authRouter.get('/config', (req: Request, res: Response) => {
  res.json({
    googleEnabled: isGoogleOAuthConfigured(),
    googleClientId: (process.env.GOOGLE_CLIENT_ID || '').trim() || null,
    smtpConfigured: isSmtpConfigured(),
    backendOrigin: getBackendBaseUrl(req),
  });
});

// 1. Register new user (strictly requires SMTP verification)
authRouter.post('/register', authActionRateLimiter, async (req: Request, res: Response) => {
  try {
    const { fullName, email, password, confirmPassword } = req.body as {
      fullName?: string;
      email?: string;
      password?: string;
      confirmPassword?: string;
    };

    const trimmedName = typeof fullName === 'string' ? fullName.trim() : '';
    const normalizedEmail = typeof email === 'string' ? normalizeEmail(email) : '';

    if (trimmedName.length < 2 || trimmedName.length > 100) {
      res.status(400).json({ error: 'Please enter your full name (2–100 characters).' });
      return;
    }
    if (!isValidEmail(normalizedEmail)) {
      res.status(400).json({ error: 'Please enter a valid email address.' });
      return;
    }
    const strength = validatePasswordStrength(password || '');
    if (!strength.valid) {
      res.status(400).json({ error: strength.error });
      return;
    }
    if (typeof confirmPassword === 'string' && confirmPassword !== password) {
      res.status(400).json({ error: 'Passwords do not match.' });
      return;
    }

    const existing = findUserByEmail(normalizedEmail);
    if (existing) {
      res.status(409).json({
        error: 'An account with this email already exists. Please sign in or reset your password.',
      });
      return;
    }

    if (!isSmtpConfigured()) {
      res.status(503).json({
        error:
          'SMTP email delivery is not configured yet (SMTP_HOST, SMTP_USER, SMTP_PASS). Please configure SMTP secrets to enable email verification, or sign in with Google.',
      });
      return;
    }

    const passwordHash = await hashPassword(password!);
    const now = new Date().toISOString();

    const insertInfo = db
      .prepare(
        `INSERT INTO users (full_name, email, password_hash, email_verified, created_at, updated_at)
         VALUES (?, ?, ?, 0, ?, ?)`
      )
      .run(trimmedName, normalizedEmail, passwordHash, now, now);

    const userId = Number(insertInfo.lastInsertRowid);
    const rawToken = createAuthToken(userId, 'verify_email', 24 * 60 * 60 * 1000);
    const frontendUrl = getFrontendBaseUrl(req);
    const verifyUrl = `${frontendUrl}/?auth=verify&token=${encodeURIComponent(rawToken)}`;

    try {
      await sendVerificationEmail(normalizedEmail, trimmedName, verifyUrl);
    } catch (mailErr) {
      // Roll back unverified user if SMTP send failed so they are not stranded
      db.prepare('DELETE FROM users WHERE id = ?').run(userId);
      const detail = mailErr instanceof Error ? mailErr.message : 'Unable to send verification email.';
      console.error('[auth/register] SMTP delivery failed:', mailErr);
      res.status(503).json({
        error: `Could not send verification email via SMTP: ${detail}`,
      });
      return;
    }

    provisionUserWorkspace(userId);

    res.status(201).json({
      requiresVerification: true,
      email: normalizedEmail,
      message: `Account created! We sent a verification link to ${normalizedEmail}. Please verify your email before signing in.`,
    });
  } catch (err) {
    console.error('[auth/register] Registration error:', err);
    const msg = err instanceof Error ? err.message : 'Registration failed.';
    res.status(500).json({ error: msg });
  }
});

// 2. Verify Email
authRouter.post('/verify-email', async (req: Request, res: Response) => {
  const token = typeof req.body?.token === 'string' ? req.body.token : '';
  const result = consumeAuthToken(token, 'verify_email');
  if (!result.valid) {
    res.status(400).json({ error: result.error });
    return;
  }

  const now = new Date().toISOString();
  db.prepare('UPDATE users SET email_verified = 1, updated_at = ? WHERE id = ?').run(now, result.userId);
  provisionUserWorkspace(result.userId);

  const user = findUserById(result.userId);
  res.json({
    verified: true,
    email: user?.email || null,
    message: 'Email address verified successfully. You can now sign in to your workspace.',
  });
});

// Resend Verification Email
authRouter.post('/resend-verification', authActionRateLimiter, async (req: Request, res: Response) => {
  try {
    const email = typeof req.body?.email === 'string' ? normalizeEmail(req.body.email) : '';
    if (!isValidEmail(email)) {
      res.status(400).json({ error: 'Please enter a valid email address.' });
      return;
    }
    if (!isSmtpConfigured()) {
      res.status(503).json({
        error: 'SMTP email delivery is not configured yet (SMTP_HOST, SMTP_USER, SMTP_PASS).',
      });
      return;
    }

    const user = findUserByEmail(email);
    if (user && !user.email_verified) {
      const rawToken = createAuthToken(user.id, 'verify_email', 24 * 60 * 60 * 1000);
      const frontendUrl = getFrontendBaseUrl(req);
      const verifyUrl = `${frontendUrl}/?auth=verify&token=${encodeURIComponent(rawToken)}`;
      await sendVerificationEmail(user.email, user.full_name, verifyUrl);
    }

    res.json({
      sent: true,
      message: 'If your account awaits verification, a fresh verification email has been dispatched.',
    });
  } catch (err) {
    if (err instanceof SmtpNotConfiguredError) {
      res.status(503).json({ error: err.message });
      return;
    }
    console.error('[auth/resend-verification] Error:', err);
    res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to resend verification email.' });
  }
});

// 3. Login (Email + Password + Remember me)
authRouter.post('/login', loginRateLimiter, async (req: Request, res: Response) => {
  try {
    const { email, password, rememberMe } = req.body as {
      email?: string;
      password?: string;
      rememberMe?: boolean;
    };

    const normalizedEmail = typeof email === 'string' ? normalizeEmail(email) : '';
    if (!isValidEmail(normalizedEmail) || typeof password !== 'string' || !password) {
      res.status(400).json({ error: 'Please enter both a valid email address and password.' });
      return;
    }

    const user = findUserByEmail(normalizedEmail);
    if (!user) {
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }

    if (!user.password_hash) {
      res.status(400).json({
        error:
          'This account was created with Google Sign-In. Please click "Continue with Google", or use "Forgot password?" to add a password.',
      });
      return;
    }

    const matches = await verifyPassword(password, user.password_hash);
    if (!matches) {
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }

    if (!user.email_verified) {
      res.status(403).json({
        error: 'Please verify your email address before signing in. Check your inbox for the verification link.',
        requiresVerification: true,
        email: user.email,
      });
      return;
    }

    provisionUserWorkspace(user.id);
    const sessionToken = createSessionForUser(req, res, user.id, Boolean(rememberMe));

    res.json({
      user: toPublicAuthUser(user),
      sessionToken,
    });
  } catch (err) {
    console.error('[auth/login] Error:', err);
    res.status(500).json({ error: err instanceof Error ? err.message : 'Sign-in failed.' });
  }
});

// 4a. Google OAuth URL for popup window (supports cross-origin Netlify frontend + hosted Express backend)
authRouter.get('/google/url', (req: Request, res: Response) => {
  const cfg = getGoogleClientConfig();
  if (!cfg) {
    console.warn('[auth/google/url] Requested Google Sign-In without GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET.');
    res.status(503).json({
      error:
        'Google Sign-In requires GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET to be set in your server environment.',
    });
    return;
  }

  const rememberMe = req.query.rememberMe === 'true';
  const backendUrl = getBackendBaseUrl(req);
  const redirectUri = `${backendUrl}/api/auth/google/callback`;

  const requestedOriginRaw =
    typeof req.query.frontendOrigin === 'string' ? req.query.frontendOrigin : undefined;
  const requestedOrigin =
    requestedOriginRaw && isOriginAllowed(requestedOriginRaw, req)
      ? normalizeOriginUrl(requestedOriginRaw)
      : null;
  const frontendOrigin = requestedOrigin || getFrontendBaseUrl(req);

  const state = signStatePayload({
    rememberMe,
    frontendOrigin,
    nonce: crypto.randomBytes(16).toString('hex'),
    exp: Date.now() + 10 * 60 * 1000,
  });

  const client = new OAuth2Client(cfg.clientId, cfg.clientSecret, redirectUri);
  const authUrl = client.generateAuthUrl({
    access_type: 'online',
    scope: ['openid', 'email', 'profile'],
    prompt: 'select_account',
    state,
  });

  res.json({ url: authUrl, redirectUri });
});

function renderPopupCallbackHtml(
  payload: {
    type: 'GOOGLE_AUTH_SUCCESS' | 'GOOGLE_AUTH_ERROR';
    handoffToken?: string;
    rememberMe?: boolean;
    error?: string;
  },
  targetOrigin?: string | null
): string {
  const serialized = JSON.stringify(payload).replace(/</g, '\\u003c');
  const safePostOrigin = JSON.stringify(targetOrigin || '*').replace(/</g, '\\u003c');
  const safeFallbackUrl = JSON.stringify(targetOrigin || '/').replace(/</g, '\\u003c');
  return `<!doctype html>
<html>
  <head>
    <meta charset="utf-8" />
    <title>KnowSphere 3D — Google Sign-In</title>
  </head>
  <body style="margin:0;padding:32px;background:#050816;color:#e2e8f0;font-family:system-ui,sans-serif;text-align:center;">
    <p>${payload.type === 'GOOGLE_AUTH_SUCCESS' ? 'Authentication complete. Returning to KnowSphere 3D...' : 'Sign-in could not be completed. Closing window...'}</p>
    <script>
      (function () {
        var msg = ${serialized};
        var targetOrigin = ${safePostOrigin};
        var fallbackUrl = ${safeFallbackUrl};
        if (window.opener && !window.opener.closed) {
          try {
            window.opener.postMessage(msg, targetOrigin);
          } catch (e) {
            window.opener.postMessage(msg, '*');
          }
          window.close();
        } else {
          window.location.href = fallbackUrl;
        }
      })();
    </script>
  </body>
</html>`;
}

// 4b. Google OAuth Popup Callback
authRouter.get(['/google/callback', '/google/callback/'], async (req: Request, res: Response) => {
  const stateRaw = typeof req.query.state === 'string' ? req.query.state : '';
  const parsedState = verifyStatePayload<{ rememberMe?: boolean; frontendOrigin?: string }>(stateRaw);
  const validatedFrontendOrigin =
    parsedState?.frontendOrigin && isOriginAllowed(parsedState.frontendOrigin, req)
      ? normalizeOriginUrl(parsedState.frontendOrigin)
      : normalizeOriginUrl(process.env.FRONTEND_URL);

  const oauthError = typeof req.query.error === 'string' ? req.query.error : '';
  if (oauthError) {
    const friendly =
      oauthError === 'access_denied'
        ? 'Google sign-in was cancelled.'
        : `Google sign-in failed (${oauthError}).`;
    console.warn('[auth/google/callback] Google returned OAuth error:', oauthError);
    res.send(
      renderPopupCallbackHtml({ type: 'GOOGLE_AUTH_ERROR', error: friendly }, validatedFrontendOrigin)
    );
    return;
  }

  const code = typeof req.query.code === 'string' ? req.query.code : '';
  if (!code || !parsedState) {
    console.warn('[auth/google/callback] Missing code or invalid/expired signed state.');
    res
      .status(400)
      .send(
        renderPopupCallbackHtml(
          { type: 'GOOGLE_AUTH_ERROR', error: 'Invalid or expired Google OAuth session state.' },
          validatedFrontendOrigin
        )
      );
    return;
  }

  const backendUrl = getBackendBaseUrl(req);
  const redirectUri = `${backendUrl}/api/auth/google/callback`;

  try {
    const user = await verifyGoogleIdTokenAndUpsertUser({ code, redirectUri });
    // Issue single-use 2-minute handoff token so the frontend establishes its own session
    const handoffToken = createAuthToken(user.id, 'oauth_handoff', 2 * 60 * 1000);
    res.send(
      renderPopupCallbackHtml(
        {
          type: 'GOOGLE_AUTH_SUCCESS',
          handoffToken,
          rememberMe: Boolean(parsedState.rememberMe),
        },
        validatedFrontendOrigin
      )
    );
  } catch (err) {
    console.error('[auth/google/callback] Token verification/exchange error (redirectUri=' + redirectUri + '):', err);
    const msg = err instanceof Error ? err.message : 'Google token verification failed.';
    res.status(400).send(
      renderPopupCallbackHtml({ type: 'GOOGLE_AUTH_ERROR', error: msg }, validatedFrontendOrigin)
    );
  }
});

// 4c. Exchange single-use Google popup handoff token from frontend
authRouter.post('/google/handoff', authActionRateLimiter, (req: Request, res: Response) => {
  const { handoffToken, rememberMe } = req.body as { handoffToken?: string; rememberMe?: boolean };
  const result = consumeAuthToken(typeof handoffToken === 'string' ? handoffToken : '', 'oauth_handoff');
  if (!result.valid) {
    res.status(401).json({ error: result.error });
    return;
  }

  const user = findUserById(result.userId);
  if (!user) {
    res.status(401).json({ error: 'User account not found.' });
    return;
  }

  provisionUserWorkspace(user.id);
  const sessionToken = createSessionForUser(req, res, user.id, Boolean(rememberMe));
  res.json({ user: toPublicAuthUser(user), sessionToken });
});

// 4d. Direct Google ID-token / auth-code endpoint (POST /api/auth/google)
authRouter.post('/google', authActionRateLimiter, async (req: Request, res: Response) => {
  try {
    const { credential, code, redirectUri, rememberMe } = req.body as {
      credential?: string;
      code?: string;
      redirectUri?: string;
      rememberMe?: boolean;
    };

    if (!credential && !code) {
      res.status(400).json({ error: 'Google ID token credential or authorization code is required.' });
      return;
    }

    const resolvedRedirect = redirectUri || `${getBackendBaseUrl(req)}/api/auth/google/callback`;
    const user = await verifyGoogleIdTokenAndUpsertUser({
      idToken: credential,
      code,
      redirectUri: resolvedRedirect,
    });

    const sessionToken = createSessionForUser(req, res, user.id, Boolean(rememberMe));
    res.json({ user: toPublicAuthUser(user), sessionToken });
  } catch (err) {
    console.error('[auth/google] Direct token sign-in error:', err);
    const msg = err instanceof Error ? err.message : 'Google authentication failed.';
    res.status(401).json({ error: msg });
  }
});

// 5. Forgot Password
authRouter.post('/forgot-password', authActionRateLimiter, async (req: Request, res: Response) => {
  try {
    const email = typeof req.body?.email === 'string' ? normalizeEmail(req.body.email) : '';
    if (!isValidEmail(email)) {
      res.status(400).json({ error: 'Please enter a valid email address.' });
      return;
    }

    if (!isSmtpConfigured()) {
      res.status(503).json({
        error:
          'SMTP email delivery is not configured yet (SMTP_HOST, SMTP_USER, SMTP_PASS). Please configure SMTP secrets to send password reset links.',
      });
      return;
    }

    const user = findUserByEmail(email);
    if (user) {
      const rawToken = createAuthToken(user.id, 'reset_password', 30 * 60 * 1000);
      const frontendUrl = getFrontendBaseUrl(req);
      const resetUrl = `${frontendUrl}/?auth=reset&token=${encodeURIComponent(rawToken)}`;
      await sendPasswordResetEmail(user.email, user.full_name, resetUrl);
    }

    // Neutral response prevents account enumeration
    res.json({
      sent: true,
      message: `If an account exists for ${email}, a password reset link has been sent. Please check your inbox.`,
    });
  } catch (err) {
    if (err instanceof SmtpNotConfiguredError) {
      res.status(503).json({ error: err.message });
      return;
    }
    console.error('[auth/forgot-password] Error:', err);
    res.status(500).json({ error: err instanceof Error ? err.message : 'Unable to send password reset email.' });
  }
});

// 6. Reset Password
authRouter.post('/reset-password', authActionRateLimiter, async (req: Request, res: Response) => {
  try {
    const { token, password, confirmPassword } = req.body as {
      token?: string;
      password?: string;
      confirmPassword?: string;
    };

    const strength = validatePasswordStrength(password || '');
    if (!strength.valid) {
      res.status(400).json({ error: strength.error });
      return;
    }
    if (typeof confirmPassword === 'string' && confirmPassword !== password) {
      res.status(400).json({ error: 'Passwords do not match.' });
      return;
    }

    const result = consumeAuthToken(token || '', 'reset_password');
    if (!result.valid) {
      res.status(400).json({ error: result.error });
      return;
    }

    const newHash = await hashPassword(password!);
    const now = new Date().toISOString();

    db.prepare('UPDATE users SET password_hash = ?, email_verified = 1, updated_at = ? WHERE id = ?').run(
      newHash,
      now,
      result.userId
    );
    // Invalidate all active sessions for security
    db.prepare('DELETE FROM sessions WHERE user_id = ?').run(result.userId);
    clearSessionCookie(req, res);

    res.json({
      reset: true,
      message: 'Your password has been updated securely. Please sign in with your new password.',
    });
  } catch (err) {
    console.error('[auth/reset-password] Error:', err);
    res.status(500).json({ error: err instanceof Error ? err.message : 'Password reset failed.' });
  }
});

// 7. Current Authenticated User
authRouter.get('/me', (req: Request, res: Response) => {
  const extracted = extractAuthUserFromRequest(req);
  if (!extracted) {
    res.status(401).json({ authenticated: false, user: null });
    return;
  }
  res.json({ authenticated: true, user: extracted.user });
});

// 8. Logout
authRouter.post('/logout', (req: AuthenticatedRequest, res: Response) => {
  const extracted = extractAuthUserFromRequest(req);
  if (extracted) {
    db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(extracted.tokenHash);
  }
  clearSessionCookie(req, res);
  res.json({ loggedOut: true });
});
