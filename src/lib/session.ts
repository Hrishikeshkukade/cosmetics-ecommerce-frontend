import type { AuthResponse, Role } from '@/api/types';

export interface Session {
  token: string;
  user: { id: number; username: string; email: string; role: Role };
}

/**
 * The access token lives in memory only: a script injected into the page cannot
 * find it in storage, and closing the tab discards it. The long-lived part of the
 * sign-in is an HttpOnly cookie the browser keeps and scripts cannot read.
 */
let current: Session | null = null;

/** A non-secret "this browser was signed in" hint, so visitors who never signed in do not trigger a refresh call. */
const HINT_KEY = 'ssd.signedIn';

export const getSession = (): Session | null => current;
export const setSession = (session: Session | null) => {
  current = session;
};

export function hasSessionHint(): boolean {
  try {
    return localStorage.getItem(HINT_KEY) === '1';
  } catch {
    return false;
  }
}

export function setSessionHint(on: boolean) {
  try {
    if (on) localStorage.setItem(HINT_KEY, '1');
    else localStorage.removeItem(HINT_KEY);
    localStorage.removeItem('ssd.session'); // older versions kept the token here
  } catch {
    /* storage unavailable */
  }
}

/** Seconds since epoch at which the JWT expires, or null if it cannot be read. */
export function tokenExpiry(token: string): number | null {
  try {
    const payload = token.split('.')[1];
    if (!payload) return null;
    const json = JSON.parse(atob(payload.replace(/-/g, '+').replace(/_/g, '/')));
    return typeof json.exp === 'number' ? json.exp : null;
  } catch {
    return null;
  }
}

export function isExpired(token: string, now = Date.now()): boolean {
  const exp = tokenExpiry(token);
  return exp !== null && exp * 1000 <= now;
}

export function sessionFromAuth(auth: AuthResponse): Session | null {
  if (!auth.token) return null;
  return { token: auth.token, user: { id: auth.id, username: auth.username, email: auth.email, role: auth.role } };
}
