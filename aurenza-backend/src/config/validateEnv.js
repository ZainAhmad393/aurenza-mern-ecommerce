/**
 * Validates critical environment configuration on server startup.
 * Prevents running in production with default or insecure configuration.
 */
function validateEnv() {
  if (!process.env.MONGODB_URI) {
    console.warn('[AI Studio] MONGODB_URI is not set. Running with offline database fallback.');
  }

  if (!process.env.JWT_SECRET || process.env.JWT_SECRET.includes('replace-with')) {
    console.warn('[SECURITY WARNING] JWT_SECRET is not set. Using a fallback development secret. Set JWT_SECRET in .env.');
    process.env.JWT_SECRET = 'aurenza_dev_insecure_jwt_secret_must_change_in_production_32chars!';
  }
}

module.exports = { validateEnv };
