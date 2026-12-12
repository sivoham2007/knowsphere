import nodemailer from 'nodemailer';

export class SmtpNotConfiguredError extends Error {
  constructor(message = 'Email delivery requires SMTP server configuration (SMTP_HOST, SMTP_USER, SMTP_PASS).') {
    super(message);
    this.name = 'SmtpNotConfiguredError';
  }
}

interface SmtpConfig {
  host: string;
  port: number;
  secure: boolean;
  user: string;
  pass: string;
  from: string;
}

function getSmtpConfig(): SmtpConfig | null {
  const host = (process.env.SMTP_HOST || '').trim();
  const user = (process.env.SMTP_USER || '').trim();
  const pass = (process.env.SMTP_PASS || '').trim();
  if (!host || !user || !pass) {
    return null;
  }
  const port = Number(process.env.SMTP_PORT || '587') || 587;
  const secure = process.env.SMTP_SECURE === 'true' || port === 465;
  const from = (process.env.SMTP_FROM || `KnowSphere 3D <${user}>`).trim();
  return { host, port, secure, user, pass, from };
}

export function isSmtpConfigured(): boolean {
  return getSmtpConfig() !== null;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function buildEmailLayout(title: string, greeting: string, bodyText: string, ctaLabel: string, ctaUrl: string, footerNote: string): string {
  const safeUrl = escapeHtml(ctaUrl);
  return `<!doctype html>
<html>
  <body style="margin:0;padding:24px;background:#050816;color:#e2e8f0;font-family:'Segoe UI',Arial,sans-serif;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;margin:0 auto;background:#0b132d;border:1px solid #1e3a8a;border-radius:16px;overflow:hidden;">
      <tr>
        <td style="padding:28px 32px;border-bottom:1px solid #1e293b;">
          <div style="font-size:20px;font-weight:700;color:#ffffff;letter-spacing:-0.02em;">KnowSphere 3D</div>
          <div style="font-size:12px;color:#38bdf8;margin-top:4px;">Intelligent Document Knowledge &amp; Question Answering</div>
        </td>
      </tr>
      <tr>
        <td style="padding:28px 32px;">
          <h1 style="margin:0 0 12px;font-size:20px;color:#ffffff;">${escapeHtml(title)}</h1>
          <p style="margin:0 0 14px;font-size:14px;line-height:1.6;color:#cbd5e1;">${escapeHtml(greeting)}</p>
          <p style="margin:0 0 24px;font-size:14px;line-height:1.6;color:#cbd5e1;">${escapeHtml(bodyText)}</p>
          <a href="${safeUrl}" style="display:inline-block;padding:12px 24px;background:#2563eb;color:#ffffff;text-decoration:none;font-size:14px;font-weight:600;border-radius:999px;">
            ${escapeHtml(ctaLabel)}
          </a>
          <p style="margin:24px 0 8px;font-size:12px;color:#94a3b8;">Or copy and paste this link into your browser:</p>
          <p style="margin:0;font-size:12px;word-break:break-all;color:#38bdf8;">${safeUrl}</p>
        </td>
      </tr>
      <tr>
        <td style="padding:18px 32px;background:#070b1e;border-top:1px solid #1e293b;font-size:12px;color:#64748b;">
          ${escapeHtml(footerNote)}
        </td>
      </tr>
    </table>
  </body>
</html>`;
}

async function sendTransactionalEmail(params: {
  to: string;
  subject: string;
  text: string;
  html: string;
}): Promise<void> {
  const cfg = getSmtpConfig();
  if (!cfg) {
    throw new SmtpNotConfiguredError();
  }

  const transporter = nodemailer.createTransport({
    host: cfg.host,
    port: cfg.port,
    secure: cfg.secure,
    auth: {
      user: cfg.user,
      pass: cfg.pass,
    },
  });

  await transporter.sendMail({
    from: cfg.from,
    to: params.to,
    subject: params.subject,
    text: params.text,
    html: params.html,
  });
}

export async function sendVerificationEmail(toEmail: string, fullName: string, verifyUrl: string): Promise<void> {
  await sendTransactionalEmail({
    to: toEmail,
    subject: 'Verify your KnowSphere 3D account',
    text: `Hello ${fullName},\n\nWelcome to KnowSphere 3D. Verify your email address to activate your workspace:\n${verifyUrl}\n\nThis link expires in 24 hours. If you did not create this account, you can safely ignore this message.`,
    html: buildEmailLayout(
      'Verify Your Email Address',
      `Hello ${fullName},`,
      'Welcome to KnowSphere 3D. Confirm your email address below to activate your account and access your isolated Knowledge Base workspace.',
      'Verify Email Address',
      verifyUrl,
      'This verification link expires in 24 hours. If you did not create an account, you can ignore this email.'
    ),
  });
}

export async function sendPasswordResetEmail(toEmail: string, fullName: string, resetUrl: string): Promise<void> {
  await sendTransactionalEmail({
    to: toEmail,
    subject: 'Reset your KnowSphere 3D password',
    text: `Hello ${fullName},\n\nWe received a request to reset your KnowSphere 3D password. Open the link below to choose a new password:\n${resetUrl}\n\nThis link expires in 30 minutes and can only be used once.`,
    html: buildEmailLayout(
      'Reset Your Password',
      `Hello ${fullName},`,
      'We received a request to reset the password for your KnowSphere 3D account. Click the button below to choose a new password.',
      'Reset Password',
      resetUrl,
      'This reset link expires in 30 minutes and can only be used once. If you did not request a reset, no changes have been made.'
    ),
  });
}
