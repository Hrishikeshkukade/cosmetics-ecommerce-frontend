import { describe, expect, it } from 'vitest';
import { fakeToken } from '@/test/render';
import { getSession, hasSessionHint, isExpired, setSession, setSessionHint, tokenExpiry } from './session';

describe('session', () => {
  it('reads the expiry from the token', () => {
    expect(tokenExpiry(fakeToken(2_000_000_000))).toBe(2_000_000_000);
    expect(tokenExpiry('not-a-token')).toBeNull();
  });

  it('knows when a token has expired', () => {
    expect(isExpired(fakeToken(Math.floor(Date.now() / 1000) - 10))).toBe(true);
    expect(isExpired(fakeToken())).toBe(false);
  });

  it('keeps the token in memory, never in storage', () => {
    setSession({ token: fakeToken(), user: { id: 1, username: 'a', email: 'a@b.c', role: 'CUSTOMER' } });
    expect(getSession()?.user.username).toBe('a');
    expect(JSON.stringify({ ...localStorage })).not.toContain('x.');
  });

  it('keeps only a harmless hint and removes the old stored token', () => {
    localStorage.setItem('ssd.session', 'old token');
    setSessionHint(true);
    expect(hasSessionHint()).toBe(true);
    expect(localStorage.getItem('ssd.session')).toBeNull();
    setSessionHint(false);
    expect(hasSessionHint()).toBe(false);
  });
});
