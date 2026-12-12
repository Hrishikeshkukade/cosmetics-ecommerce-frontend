import type { AuthResponse, Role } from '@/api/types';
import { readJson, writeJson } from './storage';

export interface Session {
  token: string;
  user: { id: number; username: string; email: string; role: Role };
}

const KEY = 'ssd.session';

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

export function loadSession(): Session | null {
  const session = readJson<Session | null>(KEY, null);
  if (!session?.token || !session.user || isExpired(session.token)) {
    writeJson(KEY, null);
    return null;
  }
  return session;
}

export function saveSession(session: Session | null) {
  writeJson(KEY, session);
}

export function sessionFromAuth(auth: AuthResponse): Session | null {
  if (!auth.token) return null;
  return { token: auth.token, user: { id: auth.id, username: auth.username, email: auth.email, role: auth.role } };
}
