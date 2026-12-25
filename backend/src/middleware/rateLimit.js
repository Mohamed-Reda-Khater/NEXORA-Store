'use strict';

/**
 * A small fixed-window limiter kept in memory. The API runs as one process,
 * so this is enough to stop a script from hammering the code endpoints, and
 * it needs no extra dependency. Swap for a shared store if the API is ever
 * scaled to several instances.
 */
const buckets = new Map();

function sweep(now) {
  for (const [key, entry] of buckets) {
    if (entry.resetAt <= now) buckets.delete(key);
  }
}

/**
 * @param {object} options
 * @param {number} options.windowMs  Window length in milliseconds.
 * @param {number} options.max       Requests allowed per key per window.
 * @param {(req) => string} [options.key]  Bucket key, IP by default.
 * @param {string} [options.message]
 */
function rateLimit({ windowMs, max, key, message }) {
  return function limiter(req, res, next) {
    const now = Date.now();
    if (buckets.size > 5000) sweep(now);

    const bucketKey = key ? key(req) : req.ip || 'unknown';
    let entry = buckets.get(bucketKey);

    if (!entry || entry.resetAt <= now) {
      entry = { count: 0, resetAt: now + windowMs };
      buckets.set(bucketKey, entry);
    }

    entry.count += 1;

    if (entry.count > max) {
      const retryAfterSeconds = Math.max(1, Math.ceil((entry.resetAt - now) / 1000));
      res.set('Retry-After', String(retryAfterSeconds));
      return res.status(429).json({
        error: {
          code: 'TOO_MANY_REQUESTS',
          message: message || 'Too many attempts. Please wait a moment and try again.',
          statusCode: 429,
          details: [{ field: 'retryAfterSeconds', message: String(retryAfterSeconds) }],
          retryAfterSeconds,
        },
      });
    }

    return next();
  };
}

rateLimit.reset = () => buckets.clear();

module.exports = rateLimit;
