const net = require('net');

const DANGEROUS_KEYS = new Set(['__proto__', 'constructor', 'prototype']);
const FAILED_LOGIN_WINDOW_MS = 15 * 60 * 1000;
const LOCKOUT_DURATION_MS = 15 * 60 * 1000;
const MAX_FAILED_LOGIN_ATTEMPTS = 6;

const failedLoginStore = new Map();

function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, (ch) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  }[ch]));
}

/**
 * Recursively clones input while stripping prototype-pollution keys and MongoDB $-operators.
 */
function sanitizeInput(value, depth = 0) {
  if (depth > 18) return undefined;
  if (value === null || value === undefined) return value;
  if (typeof value === 'string') {
    return value.replace(/\0/g, '');
  }
  if (typeof value !== 'object') {
    return value;
  }
  if (value instanceof Date) {
    return value;
  }
  if (Array.isArray(value)) {
    return value.map((item) => sanitizeInput(item, depth + 1));
  }

  const out = {};
  for (const [key, val] of Object.entries(value)) {
    if (!key) continue;
    if (key.startsWith('$') || DANGEROUS_KEYS.has(key)) {
      continue;
    }
    out[key] = sanitizeInput(val, depth + 1);
  }
  return out;
}

function isPrivateOrLocalHostname(hostname) {
  const host = String(hostname || '').trim().toLowerCase().replace(/^\[|\]$/g, '');
  if (!host) return true;
  if (
    host === 'localhost' ||
    host.endsWith('.local') ||
    host.endsWith('.internal') ||
    host === 'metadata.google.internal'
  ) {
    return true;
  }
  const ipType = net.isIP(host);
  if (ipType === 4) {
    const parts = host.split('.').map(Number);
    if (parts[0] === 10 || parts[0] === 127 || parts[0] === 0) return true;
    if (parts[0] === 169 && parts[1] === 254) return true;
    if (parts[0] === 192 && parts[1] === 168) return true;
    if (parts[0] === 172 && parts[1] >= 16 && parts[1] <= 31) return true;
  } else if (ipType === 6) {
    if (host === '::1' || host === '::' || host.startsWith('fe80:') || host.startsWith('fc') || host.startsWith('fd')) {
      return true;
    }
  }
  return false;
}

/**
 * Validates URL strings against javascript:/data: HTML schemes and internal SSRF targets.
 */
function isSafeUrl(raw, { allowRelative = true, allowDataImage = false, blockPrivateHosts = true } = {}) {
  if (typeof raw !== 'string') return false;
  const trimmed = raw.trim();
  if (!trimmed) return false;
  if (/[\u0000-\u001F\u007F]/.test(trimmed)) return false;

  if (allowRelative && trimmed.startsWith('/') && !trimmed.startsWith('//')) {
    return true;
  }

  if (allowDataImage && /^data:image\/(png|jpeg|jpg|webp|gif);base64,[a-zA-Z0-9+/=]+$/i.test(trimmed)) {
    return true;
  }

  try {
    const parsed = new URL(trimmed);
    if (!['http:', 'https:'].includes(parsed.protocol)) {
      return false;
    }
    if (blockPrivateHosts && isPrivateOrLocalHostname(parsed.hostname)) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

function getThrottleKey(email = '', ip = '') {
  return `${String(email || '').trim().toLowerCase()}|${String(ip || '').trim()}`;
}

function checkLoginThrottle(email, ip, now = Date.now()) {
  const key = getThrottleKey(email, ip);
  const entry = failedLoginStore.get(key);
  if (!entry) return { locked: false, attempts: 0, retryAfterSec: 0 };

  if (entry.lockedUntil && entry.lockedUntil > now) {
    return {
      locked: true,
      attempts: entry.count,
      retryAfterSec: Math.max(1, Math.ceil((entry.lockedUntil - now) / 1000)),
    };
  }

  if (now - entry.firstAttemptAt > FAILED_LOGIN_WINDOW_MS) {
    failedLoginStore.delete(key);
    return { locked: false, attempts: 0, retryAfterSec: 0 };
  }

  return { locked: false, attempts: entry.count, retryAfterSec: 0 };
}

function recordFailedLogin(email, ip, now = Date.now()) {
  const key = getThrottleKey(email, ip);
  let entry = failedLoginStore.get(key);
  if (!entry || now - entry.firstAttemptAt > FAILED_LOGIN_WINDOW_MS) {
    entry = { count: 0, firstAttemptAt: now, lockedUntil: 0 };
  }
  entry.count += 1;
  let justLocked = false;
  if (entry.count >= MAX_FAILED_LOGIN_ATTEMPTS) {
    entry.lockedUntil = now + LOCKOUT_DURATION_MS;
    justLocked = true;
  }
  failedLoginStore.set(key, entry);

  if (failedLoginStore.size > 4000) {
    for (const [k, v] of failedLoginStore.entries()) {
      if (v.lockedUntil <= now && now - v.firstAttemptAt > FAILED_LOGIN_WINDOW_MS) {
        failedLoginStore.delete(k);
      }
    }
  }

  return {
    attempts: entry.count,
    locked: Boolean(entry.lockedUntil > now),
    justLocked,
    retryAfterSec: entry.lockedUntil > now ? Math.ceil((entry.lockedUntil - now) / 1000) : 0,
  };
}

function clearLoginFailures(email, ip) {
  failedLoginStore.delete(getThrottleKey(email, ip));
}

function _resetLoginThrottle() {
  failedLoginStore.clear();
}

module.exports = {
  escapeHtml,
  sanitizeInput,
  isSafeUrl,
  isPrivateOrLocalHostname,
  checkLoginThrottle,
  recordFailedLogin,
  clearLoginFailures,
  _resetLoginThrottle,
  MAX_FAILED_LOGIN_ATTEMPTS,
};
