import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { authApi } from '@/api/endpoints';
import { configureHttp } from './http';
import { loadSession, saveSession, sessionFromAuth, tokenExpiry, type Session } from './session';
import { useToast } from './toast';

interface AuthApi {
  session: Session | null;
  user: Session['user'] | null;
  isAuthenticated: boolean;
  isAdmin: boolean;
  /** Resolves with the new session and whether the business may order yet. */
  login: (username: string, password: string) => Promise<{ session: Session; approvalRequired: boolean }>;
  register: typeof authApi.register;
  logout: () => void;
}

const AuthContext = createContext<AuthApi | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(loadSession);
  const sessionRef = useRef(session);
  const queryClient = useQueryClient();
  const toast = useToast();

  const apply = useCallback(
    (next: Session | null) => {
      sessionRef.current = next;
      saveSession(next);
      setSession(next);
      if (!next) queryClient.clear();
    },
    [queryClient],
  );

  const expire = useCallback(() => {
    if (!sessionRef.current) return;
    apply(null);
    toast.show({ title: 'Your session has ended', description: 'Please sign in again.', tone: 'info' });
  }, [apply, toast]);

  // The HTTP layer reads the token and reports 401s through these callbacks.
  useEffect(() => {
    configureHttp({ getToken: () => sessionRef.current?.token ?? null, onUnauthorized: expire });
  }, [expire]);

  // Sign out automatically when the token expires while the tab is open.
  useEffect(() => {
    if (!session) return;
    const exp = tokenExpiry(session.token);
    if (!exp) return;
    const ms = exp * 1000 - Date.now();
    const timer = window.setTimeout(expire, Math.min(Math.max(ms, 0), 2_147_000_000));
    return () => window.clearTimeout(timer);
  }, [session, expire]);

  // Keep several tabs in step.
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === 'ssd.session') {
        const next = loadSession();
        sessionRef.current = next;
        setSession(next);
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  const login = useCallback(
    async (username: string, password: string) => {
      const auth = await authApi.login({ username, password });
      const next = sessionFromAuth(auth);
      if (!next) throw new Error(auth.message || 'Sign in failed');
      apply(next);
      return { session: next, approvalRequired: auth.approvalRequired };
    },
    [apply],
  );

  const logout = useCallback(() => apply(null), [apply]);

  const value = useMemo<AuthApi>(
    () => ({
      session,
      user: session?.user ?? null,
      isAuthenticated: !!session,
      isAdmin: session?.user.role === 'ADMIN',
      login,
      register: authApi.register,
      logout,
    }),
    [session, login, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components -- hook belongs with its provider
export function useAuth(): AuthApi {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
