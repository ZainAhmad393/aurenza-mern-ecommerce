/**
 * Validates critical environment configuration on server startup.
 * Prevents running in production with default or insecure configuration.
 */
function validateEnv() {
  const isProduction = process.env.NODE_ENV === 'production';
  const errors = [];

  if (!process.env.MONGODB_URI) {
    errors.push('MONGODB_URI is required.');
  }

  if (isProduction) {
    if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32 || process.env.JWT_SECRET.includes('replace-with')) {
      errors.push('In production, JWT_SECRET must be set to a secure secret of at least 32 characters.');
    }
    if (!process.env.CLIENT_URL) {
      errors.push('In production, CLIENT_URL must be explicitly configured.');
    }
  } else {
    if (!process.env.JWT_SECRET) {
      console.warn('[SECURITY WARNING] JWT_SECRET is not set. Using a fallback development secret. Set JWT_SECRET in .env.');
      process.env.JWT_SECRET = 'aurenza_dev_insecure_jwt_secret_must_change_in_production_32chars!';
    }
  }

  if (errors.length > 0) {
    throw new Error(`Environment validation failed:\n  - ${errors.join('\n  - ')}`);
  }
}

module.exports = { validateEnv };
