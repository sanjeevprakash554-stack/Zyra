const ENV = require('../config/env');

let cachedTransporter = null;

function isSmtpConfigured() {
  return Boolean(ENV.SMTP_HOST && (ENV.SMTP_FROM || ENV.SMTP_USER));
}

function getTransporter() {
  if (!isSmtpConfigured()) return null;
  if (cachedTransporter) return cachedTransporter;

  // Lazy load so environments without nodemailer installed can still load app modules
  // eslint-disable-next-line global-require
  const nodemailer = require('nodemailer');
  cachedTransporter = nodemailer.createTransport({
    host: ENV.SMTP_HOST,
    port: ENV.SMTP_PORT,
    secure: ENV.SMTP_SECURE,
    auth:
      ENV.SMTP_USER && ENV.SMTP_PASS
        ? {
            user: ENV.SMTP_USER,
            pass: ENV.SMTP_PASS,
          }
        : undefined,
  });
  return cachedTransporter;
}

function escapeHtml(value) {
  return String(value || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function buildResetEmail({ recipientName, resetUrl, expiresMinutes }) {
  const appName = escapeHtml(ENV.APP_NAME);
  const safeName = escapeHtml(recipientName || 'Team Member');
  const safeUrl = escapeHtml(resetUrl);

  const text = [
    `Hello ${recipientName || 'Team Member'},`,
    '',
    `A password reset was requested for your ${ENV.APP_NAME} HRMS account.`,
    `Open the link below within ${expiresMinutes} minutes to set a new password:`,
    resetUrl,
    '',
    'If you did not request this change, you can safely ignore this email.',
  ].join('\n');

  const html = `
    <div style="font-family: Arial, sans-serif; color: #1e293b; max-width: 560px; margin: 0 auto; line-height: 1.5;">
      <h2 style="margin-bottom: 8px;">${appName} HRMS — Password Reset</h2>
      <p>Hello ${safeName},</p>
      <p>A password reset was requested for your ${appName} HRMS account. This link expires in <strong>${expiresMinutes} minutes</strong> and can only be used once.</p>
      <p style="margin: 24px 0;">
        <a href="${safeUrl}" style="background: #2563eb; color: #ffffff; text-decoration: none; padding: 11px 20px; border-radius: 6px; display: inline-block;">
          Reset Password
        </a>
      </p>
      <p style="font-size: 13px; color: #64748b;">
        If you did not request this password reset, you can safely ignore this message. Your password will remain unchanged.
      </p>
    </div>
  `.trim();

  return { subject: `${ENV.APP_NAME} HRMS — Reset your password`, text, html };
}

/**
 * Sends a password-reset email via SMTP.
 * Security: NEVER logs raw reset tokens, reset URLs, or SMTP credentials.
 * Returns honest delivery status so callers never claim an email succeeded when it failed.
 */
async function sendPasswordResetEmail({ to, recipientName, rawToken, expiresMinutes = 60 }) {
  const baseHost = String(ENV.APP_HOST || ENV.CLIENT_HOST || '').replace(/\/+$/, '');
  const resetUrl = `${baseHost}/reset-password?token=${encodeURIComponent(rawToken)}`;

  if (!isSmtpConfigured()) {
    return { sent: false, reason: 'SMTP_NOT_CONFIGURED' };
  }

  let transporter;
  try {
    transporter = getTransporter();
  } catch {
    return { sent: false, reason: 'SMTP_UNAVAILABLE' };
  }

  if (!transporter) {
    return { sent: false, reason: 'SMTP_NOT_CONFIGURED' };
  }

  try {
    const mail = buildResetEmail({ recipientName, resetUrl, expiresMinutes });
    const info = await transporter.sendMail({
      from: ENV.SMTP_FROM || ENV.SMTP_USER,
      to,
      subject: mail.subject,
      text: mail.text,
      html: mail.html,
    });
    return { sent: true, messageId: info?.messageId || null };
  } catch (err) {
    // Log error code only — never log message contents, URLs, or tokens
    console.error('SMTP password reset delivery failed:', err?.code || 'SEND_ERROR');
    return { sent: false, reason: 'SMTP_SEND_FAILED' };
  }
}

module.exports = {
  isSmtpConfigured,
  buildResetEmail,
  sendPasswordResetEmail,
};
