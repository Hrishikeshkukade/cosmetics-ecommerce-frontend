import { useState, type ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router';
import { useAuth } from '@/lib/auth';

/** Redirects to sign-in, remembering where the user wanted to go. */
export function RequireAuth({ children }: { children: ReactNode }) {
  const { isAuthenticated, ready } = useAuth();
  const location = useLocation();
  if (!ready) return null;
  if (!isAuthenticated) return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />;
  return <>{children}</>;
}

/** UI-level guard only: the backend enforces the ADMIN role on every /api/admin call. */
export function RequireAdmin({ children }: { children: ReactNode }) {
  const { isAuthenticated, isAdmin, ready } = useAuth();
  const location = useLocation();
  if (!ready) return null;
  if (!isAuthenticated) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  if (!isAdmin) return <Navigate to="/" replace />;
  return <>{children}</>;
}

/** Sign-in/registration pages are pointless once signed in. */
export function GuestOnly({ children }: { children: ReactNode }) {
  const { isAuthenticated, isAdmin } = useAuth();
  // Only for people who arrive already signed in. When someone signs in on this
  // page, the page itself decides where to go (e.g. a pending business to its
  // application), and redirecting here as well would race with it.
  const [signedInOnArrival] = useState(isAuthenticated);
  if (isAuthenticated && signedInOnArrival) return <Navigate to={isAdmin ? '/admin' : '/'} replace />;
  return <>{children}</>;
}
