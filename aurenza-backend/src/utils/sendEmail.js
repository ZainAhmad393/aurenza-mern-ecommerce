const nodemailer = require('nodemailer');
const { recordEmailLogSafe } = require('./offlineOpsStore');

function isSmtpConfigured() {
  const host = process.env.SMTP_HOST || process.env.EMAIL_HOST;
  const user = process.env.SMTP_USER || process.env.EMAIL_USER;
  const pass = process.env.SMTP_PASS || process.env.EMAIL_PASS;
  return Boolean(host && user && pass);
}

const getTransporter = () => {
  const host = process.env.SMTP_HOST || process.env.EMAIL_HOST;
  const user = process.env.SMTP_USER || process.env.EMAIL_USER;
  const pass = process.env.SMTP_PASS || process.env.EMAIL_PASS;
  const port = Number(process.env.SMTP_PORT || process.env.EMAIL_PORT) || 587;
  if (!host || !user || !pass) return null;
  return nodemailer.createTransport({ host, port, secure: port === 465, auth: { user, pass } });
};

function stripHtmlPreview(html = '') {
  return String(html || '')
    .replace(/<style[^>]*>[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&#(\d+);/g, (_, code) => {
      const n = Number(code);
      return Number.isFinite(n) && n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : ' ';
    })
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&nbsp;/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 260);
}

const sendEmail = async ({ to, subject, html, type = 'other' }) => {
  const preview = stripHtmlPreview(html);
  const transporter = getTransporter();
  if (!transporter) {
    console.warn(`[EMAIL] Outbox logged without SMTP (${type}): ${subject} -> ${to}`);
    await recordEmailLogSafe({
      to: String(to || ''),
      recipientCount: 1,
      subject,
      type,
      status: 'logged_no_smtp',
      preview,
    });
    return { status: 'logged_no_smtp' };
  }

  try {
    await transporter.sendMail({
      from: process.env.EMAIL_FROM || process.env.SMTP_USER || process.env.EMAIL_USER,
      to,
      subject,
      html,
    });
    await recordEmailLogSafe({
      to: String(to || ''),
      recipientCount: 1,
      subject,
      type,
      status: 'sent',
      preview,
    });
    return { status: 'sent' };
  } catch (err) {
    console.error('[EMAIL] Failed to send:', err.message);
    await recordEmailLogSafe({
      to: String(to || ''),
      recipientCount: 1,
      subject,
      type,
      status: 'failed',
      preview,
      errorMessage: err.message,
    });
    return { status: 'failed', error: err.message };
  }
};

const sendBulkEmail = async (recipients, subject, html, type = 'offer_broadcast') => {
  const uniqueRecipients = Array.from(
    new Set(
      (recipients || [])
        .map((r) => String(r || '').trim().toLowerCase())
        .filter((r) => /^\S+@\S+\.\S+$/.test(r))
    )
  );
  if (uniqueRecipients.length === 0) {
    return { count: 0, status: isSmtpConfigured() ? 'sent' : 'logged_no_smtp' };
  }

  const transporter = getTransporter();
  const preview = stripHtmlPreview(html);

  if (!transporter) {
    console.warn(`[EMAIL] Bulk campaign logged (${uniqueRecipients.length} recipients): ${subject}`);
    await recordEmailLogSafe({
      to: `${uniqueRecipients.slice(0, 3).join(', ')}${uniqueRecipients.length > 3 ? ` (+${uniqueRecipients.length - 3} more)` : ''}`,
      recipientCount: uniqueRecipients.length,
      subject,
      type,
      status: 'logged_no_smtp',
      preview,
    });
    return { count: uniqueRecipients.length, status: 'logged_no_smtp' };
  }

  let sentCount = 0;
  let lastError = '';
  for (const to of uniqueRecipients) {
    try {
      await transporter.sendMail({
        from: process.env.EMAIL_FROM || process.env.SMTP_USER || process.env.EMAIL_USER,
        to,
        subject,
        html,
      });
      sentCount += 1;
    } catch (err) {
      lastError = err.message;
    }
  }

  const status = sentCount > 0 ? 'sent' : 'failed';
  await recordEmailLogSafe({
    to: `${uniqueRecipients.slice(0, 3).join(', ')}${uniqueRecipients.length > 3 ? ` (+${uniqueRecipients.length - 3} more)` : ''}`,
    recipientCount: uniqueRecipients.length,
    subject,
    type,
    status,
    preview,
    errorMessage: lastError,
  });

  return { count: sentCount, status };
};

module.exports = { sendEmail, sendBulkEmail, isSmtpConfigured };
