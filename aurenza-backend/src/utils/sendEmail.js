const nodemailer = require('nodemailer');
const getTransporter = () => {
  const host = process.env.SMTP_HOST || process.env.EMAIL_HOST;
  const user = process.env.SMTP_USER || process.env.EMAIL_USER;
  const pass = process.env.SMTP_PASS || process.env.EMAIL_PASS;
  const port = Number(process.env.SMTP_PORT || process.env.EMAIL_PORT) || 587;
  if (!host || !user || !pass) return null;
  return nodemailer.createTransport({ host, port, secure: port === 465, auth: { user, pass } });
};
const sendEmail = async ({ to, subject, html }) => {
  const transporter = getTransporter();
  if (!transporter) { console.warn('[EMAIL] Skipped: SMTP_HOST, SMTP_USER and SMTP_PASS are not configured.'); return; }
  try { await transporter.sendMail({ from: process.env.EMAIL_FROM || process.env.SMTP_USER || process.env.EMAIL_USER, to, subject, html }); }
  catch (err) { console.error('[EMAIL] Failed to send:', err.message); }
};
const sendBulkEmail = async (recipients, subject, html) => { for (const to of recipients) await sendEmail({ to, subject, html }); };
module.exports = { sendEmail, sendBulkEmail };
