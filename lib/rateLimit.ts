/**
 * Fixed-window, in-memory rate limiter keyed by client IP.
 *
 * This is a best-effort guard against accidental or abusive bursts that would
 * burn LLM and embedding quota. State lives in the server process, so on
 * serverless platforms each instance counts separately; use a shared store
 * (for example Upstash Redis) if you need a strict global limit.
 */

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  /** Seconds until the current window resets. */
  retryAfter: number;
}

interface Bucket {
  count: number;
  resetAt: number;
}

export function createRateLimiter(limit: number, windowMs: number) {
  const buckets = new Map<string, Bucket>();

  return function check(key: string, now: number = Date.now()): RateLimitResult {
    // Opportunistic cleanup so the map can't grow without bound.
    if (buckets.size > 10_000) {
      for (const [k, b] of buckets) if (b.resetAt <= now) buckets.delete(k);
    }

    let bucket = buckets.get(key);
    if (!bucket || bucket.resetAt <= now) {
      bucket = { count: 0, resetAt: now + windowMs };
      buckets.set(key, bucket);
    }

    const retryAfter = Math.max(0, Math.ceil((bucket.resetAt - now) / 1000));
    if (limit <= 0) return { allowed: true, remaining: Infinity, retryAfter: 0 };

    if (bucket.count >= limit) {
      return { allowed: false, remaining: 0, retryAfter };
    }
    bucket.count += 1;
    return { allowed: true, remaining: limit - bucket.count, retryAfter };
  };
}

/** Best-effort client IP from common proxy headers. */
export function clientKey(headers: Headers): string {
  const forwarded = headers.get('x-forwarded-for');
  if (forwarded) return forwarded.split(',')[0].trim();
  return headers.get('x-real-ip') ?? 'anonymous';
}
