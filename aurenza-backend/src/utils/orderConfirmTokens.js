const crypto = require('node:crypto');

let ephemeralFallbackSecret = null;

function getOrderConfirmSecret(explicitSecret) {
  if (explicitSecret && typeof explicitSecret === 'string') return explicitSecret;
  const envSecret = process.env.ORDER_CONFIRM_SECRET || process.env.JWT_SECRET;
  if (envSecret && String(envSecret).trim()) return String(envSecret).trim();
  if (process.env.NODE_ENV === 'production') {
    throw new Error('ORDER_CONFIRM_SECRET or JWT_SECRET is required in production.');
  }
  if (!ephemeralFallbackSecret) {
    ephemeralFallbackSecret = crypto.randomBytes(32).toString('hex');
  }
  return ephemeralFallbackSecret;
}

function normalizePhoneTail(raw = '') {
  const digits = String(raw || '').replace(/\D+/g, '');
  return digits.length > 9 ? digits.slice(-10) : digits;
}

function normalizeContactValue(raw = '') {
  const s = String(raw || '').trim();
  if (!s) return '';
  if (s.includes('@')) return s.toLowerCase();
  const tail = normalizePhoneTail(s);
  return tail.length >= 7 ? tail : s.toLowerCase();
}

function createOrderConfirmToken({
  orderNumber,
  contact = '',
  ttlMs = 14 * 24 * 60 * 60 * 1000,
  now = Date.now(),
  secret,
}) {
  const normOrder = String(orderNumber || '').trim().toUpperCase();
  if (!normOrder) throw new Error('orderNumber is required for confirmation token');
  const normContact = normalizeContactValue(contact);
  const exp = Number(now) + Number(ttlMs);
  const payload = Buffer.from(`${normOrder}|${normContact}|${exp}`, 'utf8').toString('base64url');
  const key = getOrderConfirmSecret(secret);
  const sig = crypto.createHmac('sha256', key).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

function timingSafeMatch(a, b) {
  const strA = String(a || '');
  const strB = String(b || '');
  if (!strA || !strB) return false;
  const bufA = Buffer.from(strA, 'utf8');
  const bufB = Buffer.from(strB, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function verifyOrderConfirmToken({
  token,
  expectedOrderNumber,
  expectedContacts = [],
  now = Date.now(),
  secret,
}) {
  if (typeof token !== 'string' || !token.includes('.')) {
    return { valid: false, reason: 'Invalid confirmation token format.' };
  }
  const parts = token.trim().split('.');
  if (parts.length !== 2 || !parts[0] || !parts[1]) {
    return { valid: false, reason: 'Malformed confirmation token.' };
  }

  const [payload, sig] = parts;
  let key;
  try {
    key = getOrderConfirmSecret(secret);
  } catch {
    return { valid: false, reason: 'Order confirmation signing is unavailable.' };
  }

  const expectedSig = crypto.createHmac('sha256', key).update(payload).digest('base64url');
  if (!timingSafeMatch(sig, expectedSig)) {
    return { valid: false, reason: 'Confirmation signature could not be verified.' };
  }

  let decoded;
  try {
    decoded = Buffer.from(payload, 'base64url').toString('utf8');
  } catch {
    return { valid: false, reason: 'Invalid token encoding.' };
  }

  const [orderNumber, contact, expRaw] = decoded.split('|');
  const exp = Number(expRaw);
  if (!orderNumber || !Number.isFinite(exp)) {
    return { valid: false, reason: 'Incomplete confirmation token.' };
  }
  if (exp < Number(now)) {
    return { valid: false, reason: 'This confirmation link has expired. Please confirm via WhatsApp or contact concierge.' };
  }

  const normExpectedOrder = String(expectedOrderNumber || '').trim().toUpperCase();
  if (normExpectedOrder && orderNumber !== normExpectedOrder) {
    return { valid: false, reason: 'Confirmation token does not match this order.' };
  }

  if (Array.isArray(expectedContacts) && expectedContacts.length > 0 && contact) {
    const allowed = new Set(
      expectedContacts.map((c) => normalizeContactValue(c)).filter(Boolean)
    );
    if (allowed.size > 0 && !allowed.has(contact)) {
      return { valid: false, reason: 'Confirmation token contact mismatch.' };
    }
  }

  return { valid: true, orderNumber, contact };
}

function parseWhatsappConfirmMessage(message = '') {
  const match = String(message || '').match(/\bCONFIRM(?:\s+ORDER)?\s+(AUR-[A-Z0-9-]{4,32})\b/i);
  return match ? match[1].toUpperCase() : null;
}

const VALID_CONFIRM_CHANNELS = new Set(['none', 'email_button', 'whatsapp', 'admin_manual', 'customer_account']);

function normalizeConfirmationChannel(raw, fallback = 'admin_manual') {
  const clean = String(raw || '').trim().toLowerCase();
  return VALID_CONFIRM_CHANNELS.has(clean) ? clean : fallback;
}

module.exports = {
  createOrderConfirmToken,
  verifyOrderConfirmToken,
  timingSafeMatch,
  parseWhatsappConfirmMessage,
  normalizeConfirmationChannel,
  normalizeContactValue,
};
