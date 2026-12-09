const { sanitizeInput } = require('../utils/securityHelpers');

const ALLOWED_LOCAL_ORIGIN_REGEX = /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i;
const ALLOWED_CLOUD_ORIGIN_REGEX = /^https:\/\/[a-z0-9-]+(\.[a-z0-9-]+)*\.(run\.app|web\.app|firebaseapp\.com)$/i;

function getConfiguredAllowedOrigins() {
  return [
    process.env.CLIENT_URL,
    process.env.ADMIN_CLIENT_URL,
    'http://localhost:3000',
    'http://127.0.0.1:3000',
    'http://localhost:5173',
  ].filter(Boolean);
}

function isTrustedOrigin(origin, reqHost = '') {
  if (!origin) return true;
  if (getConfiguredAllowedOrigins().includes(origin)) return true;
  if (ALLOWED_LOCAL_ORIGIN_REGEX.test(origin)) return true;
  if (ALLOWED_CLOUD_ORIGIN_REGEX.test(origin)) return true;

  if (reqHost) {
    try {
      const originHost = new URL(origin).host.toLowerCase();
      const expectedHosts = String(reqHost)
        .split(',')
        .map((h) => h.trim().toLowerCase())
        .filter(Boolean);
      if (expectedHosts.includes(originHost)) {
        return true;
      }
    } catch {
      return false;
    }
  }
  return false;
}

function sanitizeRequestMiddleware(req, res, next) {
  if (req.body && typeof req.body === 'object') {
    req.body = sanitizeInput(req.body);
  }
  if (req.query && typeof req.query === 'object') {
    req.query = sanitizeInput(req.query);
  }
  if (req.params && typeof req.params === 'object') {
    req.params = sanitizeInput(req.params);
  }
  next();
}

const UNSAFE_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

function originCsrfGuard(req, res, next) {
  if (!UNSAFE_METHODS.has(req.method)) return next();
  if (req.path.startsWith('/api/v1/payments/webhook')) return next();

  const hasSessionCookie = /(?:^|;\s*)aurenza_session=/.test(req.headers.cookie || '');
  if (!hasSessionCookie) return next();

  const origin = req.headers.origin;
  const referer = req.headers.referer;
  const hostHeader = req.headers['x-forwarded-host'] || req.headers.host || '';

  if (origin && !isTrustedOrigin(origin, hostHeader)) {
    return res.status(403).json({
      success: false,
      message: 'Cross-origin request blocked by security policy.',
    });
  }

  if (!origin && referer) {
    try {
      const refOrigin = new URL(referer).origin;
      if (!isTrustedOrigin(refOrigin, hostHeader)) {
        return res.status(403).json({
          success: false,
          message: 'Cross-site referer blocked by security policy.',
        });
      }
    } catch {
      return res.status(403).json({
        success: false,
        message: 'Invalid request origin metadata.',
      });
    }
  }

  return next();
}

module.exports = {
  isTrustedOrigin,
  sanitizeRequestMiddleware,
  originCsrfGuard,
};
