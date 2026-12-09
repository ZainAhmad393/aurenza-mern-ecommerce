const memoryCache = new Map();
const inFlight = new Map();

const SESSION_PREFIX = 'az_api_cache_v1:';
const DEFAULT_TTL_MS = 60_000;

function readSessionStorage(key) {
  try {
    if (typeof sessionStorage === 'undefined') return null;
    const raw = sessionStorage.getItem(`${SESSION_PREFIX}${key}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || !('data' in parsed)) return null;
    return parsed;
  } catch {
    return null;
  }
}

function writeSessionStorage(key, entry) {
  try {
    if (typeof sessionStorage === 'undefined') return;
    sessionStorage.setItem(`${SESSION_PREFIX}${key}`, JSON.stringify(entry));
  } catch {
    // ignore storage quota errors
  }
}

export function getCachedSync(key, ttlMs = DEFAULT_TTL_MS) {
  const now = Date.now();
  let entry = memoryCache.get(key);
  if (!entry) {
    entry = readSessionStorage(key);
    if (entry) memoryCache.set(key, entry);
  }
  if (!entry) return null;
  if (now - entry.updatedAt > ttlMs) return null;
  return entry.data;
}

export function setCachedValue(key, data) {
  const entry = { data, updatedAt: Date.now() };
  memoryCache.set(key, entry);
  writeSessionStorage(key, entry);
  return data;
}

export function invalidateApiCache(prefix = '') {
  for (const key of Array.from(memoryCache.keys())) {
    if (!prefix || key.startsWith(prefix)) {
      memoryCache.delete(key);
    }
  }
  try {
    if (typeof sessionStorage !== 'undefined') {
      for (let i = sessionStorage.length - 1; i >= 0; i -= 1) {
        const storageKey = sessionStorage.key(i);
        if (!storageKey || !storageKey.startsWith(SESSION_PREFIX)) continue;
        const cleanKey = storageKey.slice(SESSION_PREFIX.length);
        if (!prefix || cleanKey.startsWith(prefix)) {
          sessionStorage.removeItem(storageKey);
        }
      }
    }
  } catch {
    // ignore storage errors
  }
}

export async function cachedFetch(
  key,
  fetcher,
  { ttlMs = DEFAULT_TTL_MS, staleWhileRevalidateMs = ttlMs * 3, force = false } = {}
) {
  if (!force) {
    const cached = getCachedSync(key, ttlMs);
    if (cached !== null) {
      return cached;
    }
    const stale = getCachedSync(key, staleWhileRevalidateMs);
    if (stale !== null) {
      if (!inFlight.has(key)) {
        const bg = Promise.resolve()
          .then(() => fetcher())
          .then((data) => {
            setCachedValue(key, data);
            return data;
          })
          .catch(() => stale)
          .finally(() => {
            inFlight.delete(key);
          });
        inFlight.set(key, bg);
      }
      return stale;
    }
  }

  if (inFlight.has(key)) {
    return inFlight.get(key);
  }

  const promise = Promise.resolve()
    .then(() => fetcher())
    .then((data) => {
      setCachedValue(key, data);
      return data;
    })
    .finally(() => {
      inFlight.delete(key);
    });

  inFlight.set(key, promise);
  return promise;
}
