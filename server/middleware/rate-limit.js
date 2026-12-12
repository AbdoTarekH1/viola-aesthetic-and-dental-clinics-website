import { HttpError } from '../lib/http.js';

const buckets = new Map();

/**
 * Minimal fixed-window limiter for the endpoints that are worth guessing at
 * (login, register, cron). Deliberately in-memory: the platform runs one
 * function instance per region, so this is a speed bump, not a fortress.
 */
export function rateLimit({ key, limit, windowMs }) {
  return (req, res, next) => {
    const identity = `${key}:${req.ip}`;
    const now = Date.now();
    const bucket = buckets.get(identity);

    if (!bucket || bucket.resetAt <= now) {
      buckets.set(identity, { count: 1, resetAt: now + windowMs });
      return next();
    }

    bucket.count += 1;
    if (bucket.count > limit) {
      res.setHeader('Retry-After', Math.ceil((bucket.resetAt - now) / 1000));
      return next(new HttpError(429, 'RATE_LIMITED', 'Too many attempts. Try again in a few minutes.'));
    }
    return next();
  };
}
