import { useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router';
import { Eye, EyeOff } from 'lucide-react';
import { useAuth } from '@/lib/auth';
import { ApiError, errorMessage } from '@/lib/http';
import { Button } from '@/components/ui/Button';
import { Field, FormAlert, Input } from '@/components/ui/Form';
import { AuthShell } from './AuthShell';

export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const state = location.state as { from?: string; notice?: string } | null;
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<{ text: string; pending?: boolean } | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!username.trim() || !password) {
      setError({ text: 'Enter your username and password.' });
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const { session, approvalRequired } = await login(username.trim(), password);
      // A business not yet approved lands on its application status page.
      const target = session.user.role === 'ADMIN' ? (safeFrom(state?.from) ?? '/admin')
        : approvalRequired ? '/account/business' : (safeFrom(state?.from) ?? '/');
      navigate(target, { replace: true });
    } catch (err) {
      // 403 = account deactivated (the message explains)
      setError({ text: errorMessage(err, 'Sign in failed.'), pending: err instanceof ApiError && err.status === 403 });
      setBusy(false);
    }
  };

  return (
    <AuthShell title="Welcome back" subtitle="Sign in to your business account.">
      <form onSubmit={submit} noValidate className="space-y-5">
        {state?.notice && !error && <FormAlert tone="success">{state.notice}</FormAlert>}
        {error && <FormAlert tone={error.pending ? 'info' : 'error'}>{error.text}</FormAlert>}
        <Field label="Username">
          {(p) => <Input {...p} autoComplete="username" autoFocus value={username} onChange={(e) => setUsername(e.target.value)} />}
        </Field>
        <Field label="Password">
          {(p) => (
            <div className="relative">
              <Input {...p} type={showPassword ? 'text' : 'password'} autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} className="pr-10" />
              <button type="button" onClick={() => setShowPassword((s) => !s)} className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-stone-400 hover:text-stone-600" aria-label={showPassword ? 'Hide password' : 'Show password'}>
                {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
              </button>
            </div>
          )}
        </Field>
        <Button type="submit" size="lg" className="w-full" loading={busy}>Sign in</Button>
      </form>
      <p className="mt-8 text-center text-sm text-stone-600">
        New to Shree Samarth? <Link to="/register" className="font-semibold text-brand-700 hover:text-brand-900">Register your business</Link>
      </p>
    </AuthShell>
  );
}

function safeFrom(from?: string): string | null {
  return from && from.startsWith('/') && !from.startsWith('/login') ? from : null;
}
