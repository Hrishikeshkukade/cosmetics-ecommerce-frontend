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
          <p className="text-sm">{state?.message ?? 'Thank you for registering. Our team will verify your business.'}</p>
        </div>
        <ol className="space-y-4 text-sm text-stone-700">
          <li className="flex gap-3"><Clock className="size-5 shrink-0 text-brand-700" />Our team reviews your business details. You can sign in at any time to see the status.</li>
          <li className="flex gap-3"><Mail className="size-5 shrink-0 text-brand-700" />We email {state?.email ? <strong>{state.email}</strong> : 'you'} when it is approved, or if we need anything else.</li>
          <li className="flex gap-3"><CheckCircle2 className="size-5 shrink-0 text-brand-700" />Once approved, you can order at your business prices.</li>
        </ol>
        <div className="flex flex-wrap gap-3">
          <ButtonLink to="/login">Sign in to see your status</ButtonLink>
          <ButtonLink to="/products" variant="outline">Browse the catalogue</ButtonLink>
        </div>
      </div>
    </AuthShell>
  );
}
