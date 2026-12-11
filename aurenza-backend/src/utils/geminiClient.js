const GEMINI_MODEL = 'gemini-4-hydrogen';

let cachedClient = null;
let cachedKey = '';

function getGeminiApiKey() {
  return String(process.env.GEMINI_API_KEY || '').trim();
}

function loadGoogleGenAIClass() {
  try {
    const sdk = require('@google/genai');
    return sdk?.GoogleGenAI;
  } catch (err) {
    if (err?.code === 'MODULE_NOT_FOUND') {
      const sdkErr = new Error(
        "The '@google/genai' package is not installed in aurenza-backend. Run `npm install` in aurenza-backend and restart the server."
      );
      sdkErr.status = 503;
      sdkErr.code = 'GEMINI_SDK_MISSING';
      throw sdkErr;
    }
    throw err;
  }
}

function getGeminiClient() {
  const apiKey = getGeminiApiKey();
  if (!apiKey) {
    const err = new Error(
      'Auri (AURENZA Atelier Concierge) requires a Gemini API key configured in Settings > Secrets.'
    );
    err.status = 503;
    err.code = 'GEMINI_KEY_MISSING';
    throw err;
  }

  const GoogleGenAI = loadGoogleGenAIClass();

  if (!cachedClient || cachedKey !== apiKey) {
    cachedClient = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
    cachedKey = apiKey;
  }
  return cachedClient;
}

function classifyGeminiError(err) {
  if (err?.code === 'GEMINI_SDK_MISSING') {
    return {
      status: 503,
      code: 'GEMINI_SDK_MISSING',
      message: err.message,
    };
  }

  if (err?.code === 'GEMINI_KEY_MISSING') {
    return {
      status: 503,
      code: 'GEMINI_KEY_MISSING',
      message:
        'Auri is not active yet. Please add a Gemini API key in Settings > Secrets.',
    };
  }

  const rawStatus = Number(err?.status || err?.statusCode || err?.cause?.status || 0);
  const rawMsg = String(err?.message || '');

  if (
    rawStatus === 400 ||
    rawStatus === 401 ||
    rawStatus === 403 ||
    /API_KEY_INVALID|PERMISSION_DENIED|UNAUTHENTICATED/i.test(rawMsg)
  ) {
    return {
      status: 502,
      code: 'GEMINI_AUTH_ERROR',
      message:
        'The Gemini API key could not be verified. Please check or update your key in Settings > Secrets.',
    };
  }

  if (rawStatus === 429 || /RESOURCE_EXHAUSTED|quota|rate limit/i.test(rawMsg)) {
    return {
      status: 429,
      code: 'GEMINI_RATE_LIMIT',
      message:
        'Auri is experiencing high demand right now. Please try again shortly or check your quota in Settings > Secrets.',
    };
  }

  if (rawStatus === 404 || /NOT_FOUND/i.test(rawMsg)) {
    return {
      status: 502,
      code: 'GEMINI_MODEL_ERROR',
      message: 'The AI assistant model is temporarily unavailable. Please try again later.',
    };
  }

  return {
    status: 502,
    code: 'GEMINI_UPSTREAM_ERROR',
    message: 'Unable to reach Auri right now. Please try again in a moment.',
  };
}

function isRetryableGeminiError(err) {
  if (err?.code === 'GEMINI_KEY_MISSING' || err?.code === 'GEMINI_SDK_MISSING') return false;
  const rawStatus = Number(err?.status || err?.statusCode || err?.cause?.status || 0);
  if ([400, 401, 403, 404, 429].includes(rawStatus)) return false;
  if (/API_KEY_INVALID|PERMISSION_DENIED|UNAUTHENTICATED|RESOURCE_EXHAUSTED|NOT_FOUND/i.test(String(err?.message || ''))) {
    return false;
  }
  return rawStatus >= 500 || rawStatus === 0;
}

async function callGeminiWithRetry(fn, { retries = 2, baseDelayMs = 350 } = {}) {
  let attempt = 0;
  // eslint-disable-next-line no-constant-condition
  while (true) {
    try {
      return await fn();
    } catch (err) {
      if (attempt >= retries || !isRetryableGeminiError(err)) {
        throw err;
      }
      const delay = baseDelayMs * 2 ** attempt;
      attempt += 1;
      await new Promise((resolve) => setTimeout(resolve, delay));
    }
  }
}

module.exports = {
  GEMINI_MODEL,
  getGeminiApiKey,
  getGeminiClient,
  classifyGeminiError,
  isRetryableGeminiError,
  callGeminiWithRetry,
};
