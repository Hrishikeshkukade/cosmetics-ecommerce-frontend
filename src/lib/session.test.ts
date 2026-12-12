import { describe, expect, it } from 'vitest';
import { fakeToken } from '@/test/render';
import { isExpired, loadSession, tokenExpiry } from './session';

describe('session', () => {
  it('reads the expiry from the token', () => {
    expect(tokenExpiry(fakeToken(2_000_000_000))).toBe(2_000_000_000);
    expect(tokenExpiry('not-a-token')).toBeNull();
  });

  it('drops an expired session on load', () => {
    const past = Math.floor(Date.now() / 1000) - 10;
    expect(isExpired(fakeToken(past))).toBe(true);
    localStorage.setItem('ssd.session', JSON.stringify({ token: fakeToken(past), user: { id: 1, username: 'a', email: 'a@b.c', role: 'CUSTOMER' } }));
    expect(loadSession()).toBeNull();
    expect(localStorage.getItem('ssd.session')).toBeNull();
  });

  it('survives corrupt storage', () => {
    localStorage.setItem('ssd.session', '{not json');
    expect(loadSession()).toBeNull();
  });
});
