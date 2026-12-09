const crypto = require('crypto');

let ephemeralJwtSecret = null;

/**
 * Validates critical environment configuration on server startup.
 * Uses a process-local cryptographically random secret when JWT_SECRET is omitted,
 * avoiding any hardcoded static credential literals.
 */
function validateEnv() {
  if (!process.env.MONGODB_URI) {
    console.warn('[AI Studio] MONGODB_URI is not set. Running with offline database fallback.');
  }

  if (!process.env.JWT_SECRET || process.env.JWT_SECRET.includes('replace-with')) {
    if (!ephemeralJwtSecret) {
      ephemeralJwtSecret = crypto.randomBytes(32).toString('hex');
    }
    process.env.JWT_SECRET = ephemeralJwtSecret;
    console.warn('[SECURITY] JWT_SECRET not configured; generated an ephemeral in-memory signing key for this process.');
  }
}

module.exports = { validateEnv };
