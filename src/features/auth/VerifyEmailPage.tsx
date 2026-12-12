import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router';
import { CheckCircle2, Loader2, XCircle } from 'lucide-react';
import { useQueryClient } from '@tanstack/react-query';
import { authApi } from '@/api/endpoints';
import { errorMessage } from '@/lib/http';
import { ButtonLink } from '@/components/ui/Button';
import { AuthShell } from './AuthShell';

/** Landing page of the link in the verification email. */
export default function VerifyEmailPage() {
  const [params] = useSearchParams();
  const token = params.get('token');
  const queryClient = useQueryClient();
  const started = useRef(false);
  const [state, setState] = useState<{ status: 'working' | 'done' | 'failed'; message?: string }>({
    status: token ? 'working' : 'failed',
    message: token ? undefined : 'This link is incomplete. Open the link from your email again.',
  });

  useEffect(() => {
    if (!token || started.current) return;
    started.current = true; // the link works twice anyway, but one request is enough
    authApi
      .verifyEmail(token)
      .then(() => {
        setState({ status: 'done' });
        void queryClient.invalidateQueries({ queryKey: ['profile'] });
      })
      .catch((e) => setState({ status: 'failed', message: errorMessage(e) }));
  }, [token, queryClient]);

  return (
    <AuthShell title="Email confirmation">
      {state.status === 'working' && (
        <p className="flex items-center gap-3 text-stone-600"><Loader2 className="size-5 animate-spin" />Confirming your email…</p>
      )}
      {state.status === 'done' && (
        <div className="space-y-6">
          <div className="flex items-start gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-emerald-800">
            <CheckCircle2 className="mt-0.5 size-5 shrink-0" />
            <p className="text-sm">Thank you. Your email address is confirmed.</p>
          </div>
          <ButtonLink to="/login">Continue</ButtonLink>
        </div>
      )}
      {state.status === 'failed' && (
        <div className="space-y-6">
          <div role="alert" className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-red-800">
            <XCircle className="mt-0.5 size-5 shrink-0" />
            <p className="text-sm">{state.message}</p>
          </div>
          <ButtonLink to="/login" variant="outline">Sign in</ButtonLink>
        </div>
      )}
    </AuthShell>
  );
}
