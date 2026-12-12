import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { authApi } from '@/api/endpoints';
import { configureHttp } from './http';
import { ApiError } from './http';
import { getSession, hasSessionHint, sessionFromAuth, setSession, setSessionHint, tokenExpiry, type Session } from './session';
import { useToast } from './toast';

interface AuthApi {
  session: Session | null;
  user: Session['user'] | null;
  isAuthenticated: boolean;
  isAdmin: boolean;
  /** False while a returning visitor's sign-in is being restored; guards should wait. */
  ready: boolean;
  /** Resolves with the new session and whether the business may order yet. */
  login: (username: string, password: string) => Promise<{ session: Session; approvalRequired: boolean }>;
  register: typeof authApi.register;
  logout: (message?: { title: string; description?: string }) => void;
}

const AuthContext = createContext<AuthApi | null>(null);

/** Renew the access token this long before it runs out. */
const RENEW_BEFORE_MS = 60_000;

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSessionState] = useState<Session | null>(getSession);
  // A returning visitor is restored from the refresh cookie; everyone else is ready at once.
  const [ready, setReady] = useState(() => getSession() !== null || !hasSessionHint());
  const sessionRef = useRef(session);
  const inFlight = useRef<Promise<boolean> | null>(null);
  const queryClient = useQueryClient();
  const toast = useToast();

  const apply = useCallback(
    (next: Session | null) => {
      sessionRef.current = next;
      setSession(next);
      setSessionState(next);
      if (!next) queryClient.clear();
    },
    [queryClient],
  );

  const expire = useCallback(() => {
    if (!sessionRef.current) return;
    apply(null);
    setSessionHint(false);
    toast.show({ title: 'Your session has ended', description: 'Please sign in again.', tone: 'info' });
  }, [apply, toast]);

  /** One refresh at a time, however many requests or timers ask for it. */
  const refresh = useCallback((): Promise<boolean> => {
    if (inFlight.current) return inFlight.current;
    const run = (async () => {
      try {
        const next = sessionFromAuth(await authApi.refresh());
        if (!next) return false;
        apply(next);
        setSessionHint(true);
        return true;
      } catch (error) {
        // Only a definite "no" ends the sign-in; a network blip keeps what we have.
        if (error instanceof ApiError && error.status === 401) setSessionHint(false);
        return false;
      } finally {
        inFlight.current = null;
      }
    })();
    inFlight.current = run;
    return run;
  }, [apply]);

  useEffect(() => {
    configureHttp({ getToken: () => sessionRef.current?.token ?? null, onUnauthorized: expire, refresh });
  }, [expire, refresh]);

  // Restore the sign-in of a returning visitor.
  useEffect(() => {
    if (ready) return;
    void refresh().finally(() => setReady(true));
  }, [ready, refresh]);

  // Renew the access token shortly before it expires; give up (and sign out) if that fails.
  useEffect(() => {
    if (!session) return;
    const exp = tokenExpiry(session.token);
    if (!exp) return;
    const ms = Math.max(exp * 1000 - Date.now() - RENEW_BEFORE_MS, 1_000);
    const timer = window.setTimeout(() => {
      void refresh().then((ok) => {
        if (!ok) expire();
      });
    }, Math.min(ms, 2_147_000_000));
    return () => window.clearTimeout(timer);
  }, [session, refresh, expire]);

  const login = useCallback(
    async (username: string, password: string) => {
      const auth = await authApi.login({ username, password });
      const next = sessionFromAuth(auth);
      if (!next) throw new Error(auth.message || 'Sign in failed');
      apply(next);
      setSessionHint(true);
      setReady(true);
      return { session: next, approvalRequired: auth.approvalRequired };
    },
    [apply],
  );

  const logout = useCallback(
    (message?: { title: string; description?: string }) => {
      // Tell the server first so the refresh cookie stops working everywhere, then forget locally.
      void authApi.logout().catch(() => undefined);
      apply(null);
      setSessionHint(false);
      if (message) toast.show({ ...message, tone: 'info' });
    },
    [apply, toast],
  );

  const value = useMemo<AuthApi>(
    () => ({
      session,
      user: session?.user ?? null,
      isAuthenticated: !!session,
      isAdmin: session?.user.role === 'ADMIN',
      ready,
      login,
      register: authApi.register,
      logout,
    }),
    [session, ready, login, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components -- hook belongs with its provider
export function useAuth(): AuthApi {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
