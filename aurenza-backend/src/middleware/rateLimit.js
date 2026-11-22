// Lightweight process-local limiter. For multi-instance deployments, use a shared store.
const buckets = new Map();
function limiter({ windowMs = 15 * 60 * 1000, max = 12 } = {}) {
  return (req, res, next) => {
    const now = Date.now();
    const key = `${req.ip || req.socket.remoteAddress || 'unknown'}:${req.path}`;
    let entry = buckets.get(key);
    if (!entry || entry.resetAt <= now) entry = { count: 0, resetAt: now + windowMs };
    entry.count += 1; buckets.set(key, entry);
    if (buckets.size > 5000) for (const [k, v] of buckets) if (v.resetAt <= now) buckets.delete(k);
    res.setHeader('RateLimit-Limit', max);
    res.setHeader('RateLimit-Remaining', Math.max(0, max - entry.count));
    if (entry.count > max) return res.status(429).json({ success: false, message: 'Too many attempts. Please try again later.' });
    next();
  };
}
module.exports = { authLimiter: limiter({ max: 10 }), apiLimiter: limiter({ windowMs: 60 * 1000, max: 180 }), _resetBuckets: () => buckets.clear() };
