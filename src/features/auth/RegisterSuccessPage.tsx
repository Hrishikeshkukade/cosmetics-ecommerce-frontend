import { useLocation } from 'react-router';
import { CheckCircle2, Clock, Mail } from 'lucide-react';
import { ButtonLink } from '@/components/ui/Button';
import { AuthShell } from './AuthShell';

export default function RegisterSuccessPage() {
  const state = useLocation().state as { message?: string; email?: string } | null;
  return (
    <AuthShell title="Application received">
      <div className="space-y-6">
        <div className="flex items-start gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-emerald-800">
          <CheckCircle2 className="mt-0.5 size-5 shrink-0" />
          <p className="text-sm">{state?.message ?? 'Thank you for registering. Your account is waiting for approval.'}</p>
        </div>
        <ol className="space-y-4 text-sm text-stone-700">
          <li className="flex gap-3"><Clock className="size-5 shrink-0 text-brand-700" />Our team reviews your application.</li>
          <li className="flex gap-3"><Mail className="size-5 shrink-0 text-brand-700" />We email {state?.email ? <strong>{state.email}</strong> : 'you'} as soon as your account is approved.</li>
          <li className="flex gap-3"><CheckCircle2 className="size-5 shrink-0 text-brand-700" />Then sign in and place your first order at wholesale prices.</li>
        </ol>
        <div className="flex flex-wrap gap-3">
          <ButtonLink to="/products">Browse the catalogue</ButtonLink>
          <ButtonLink to="/login" variant="outline">Go to sign in</ButtonLink>
        </div>
      </div>
    </AuthShell>
  );
}
