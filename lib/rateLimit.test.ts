import { describe, it, expect } from 'vitest';
import { createRateLimiter, clientKey } from './rateLimit';

describe('createRateLimiter', () => {
  it('allows up to the limit, then blocks until the window resets', () => {
    const check = createRateLimiter(2, 60_000);
    expect(check('ip', 0)).toMatchObject({ allowed: true, remaining: 1 });
    expect(check('ip', 1)).toMatchObject({ allowed: true, remaining: 0 });
    expect(check('ip', 2)).toMatchObject({ allowed: false, retryAfter: 60 });
    expect(check('ip', 60_000).allowed).toBe(true);
  });

  it('tracks keys independently', () => {
    const check = createRateLimiter(1, 60_000);
    expect(check('a', 0).allowed).toBe(true);
    expect(check('b', 0).allowed).toBe(true);
    expect(check('a', 0).allowed).toBe(false);
  });

  it('treats a limit of 0 as disabled', () => {
    const check = createRateLimiter(0, 60_000);
    for (let i = 0; i < 50; i++) expect(check('ip', i).allowed).toBe(true);
  });
});

describe('clientKey', () => {
  it('uses the first x-forwarded-for address', () => {
    expect(clientKey(new Headers({ 'x-forwarded-for': '1.2.3.4, 10.0.0.1' }))).toBe('1.2.3.4');
  });

  it('falls back to x-real-ip, then a shared key', () => {
    expect(clientKey(new Headers({ 'x-real-ip': '5.6.7.8' }))).toBe('5.6.7.8');
    expect(clientKey(new Headers())).toBe('anonymous');
  });
});
