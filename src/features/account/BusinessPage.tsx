import { useState, type FormEvent, type ReactNode } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, CheckCircle2, Clock, FileQuestion, Search, ShieldOff, XCircle } from 'lucide-react';
import { businessApi } from '@/api/endpoints';
import { qk } from '@/api/queries';
import type { AccountStatus, Business, BusinessHistory } from '@/api/types';
import { formatDateTime, HISTORY_ACTION_LABEL } from '@/lib/format';
import { useFormErrors } from '@/lib/forms';
import { useToast } from '@/lib/toast';
import { cn } from '@/lib/cn';
import { Button, ButtonLink } from '@/components/ui/Button';
import { Card, CardHeader, VerificationBadge } from '@/components/ui/Display';
import { FormAlert } from '@/components/ui/Form';
import { ErrorState, PageSpinner } from '@/components/ui/Feedback';
import { BusinessFields } from './BusinessFields';
import { businessFormFrom, toBusinessInput, validateBusiness, type BusinessForm } from './businessForm';

const STATUS_COPY: Record<AccountStatus, { icon: ReactNode; title: string; text: string; tone: string }> = {
  PENDING: {
    icon: <Clock className="size-6" />, tone: 'border-amber-200 bg-amber-50 text-amber-900',
    title: 'Waiting for review',
    text: 'Our team will check your business details soon. You can browse the catalogue meanwhile; ordering opens once you are approved.',
  },
  UNDER_REVIEW: {
    icon: <Search className="size-6" />, tone: 'border-sky-200 bg-sky-50 text-sky-900',
    title: 'We are reviewing your business',
    text: 'Your details are being checked right now. We will email you as soon as there is a decision.',
  },
  INFO_REQUESTED: {
    icon: <FileQuestion className="size-6" />, tone: 'border-accent-200 bg-accent-50 text-accent-900',
    title: 'We need a few more details',
    text: 'Please update your details below as asked and save. Your application goes straight back to our team.',
  },
  APPROVED: {
    icon: <CheckCircle2 className="size-6" />, tone: 'border-emerald-200 bg-emerald-50 text-emerald-900',
    title: 'Your business is verified',
    text: 'You can order at your business prices.',
  },
  REJECTED: {
    icon: <XCircle className="size-6" />, tone: 'border-red-200 bg-red-50 text-red-900',
    title: 'Your application was not approved',
    text: 'If something can be corrected, update your details below and save to apply again, or contact us through support chat.',
  },
  SUSPENDED: {
    icon: <ShieldOff className="size-6" />, tone: 'border-red-200 bg-red-50 text-red-900',
    title: 'Your account is suspended',
    text: 'New orders are paused. Your order history stays available. Please contact us through support chat.',
  },
};

function StatusPanel({ business }: { business: Business }) {
  const copy = STATUS_COPY[business.verificationStatus];
  return (
    <div className={cn('rounded-2xl border p-5', copy.tone)} role="status">
      <div className="flex items-start gap-4">
        <span className="mt-0.5 shrink-0">{copy.icon}</span>
        <div className="min-w-0 flex-1">
          <h2 className="text-lg font-semibold">{copy.title}</h2>
          <p className="mt-1 text-sm opacity-90">{copy.text}</p>
          {business.statusNote && (
            <div className="mt-3 rounded-lg bg-white/70 p-3 text-sm text-stone-800">
              <p className="font-semibold">Message from our team</p>
              <p className="mt-1 whitespace-pre-line">{business.statusNote}</p>
            </div>
          )}
          <div className="mt-4 flex flex-wrap gap-2">
            {business.canPurchase ? (
              <ButtonLink to="/products" size="sm">Start ordering</ButtonLink>
            ) : (
              <ButtonLink to="/account/support" size="sm" variant="outline">Ask us a question</ButtonLink>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function HistoryList({ history }: { history: BusinessHistory[] }) {
  return (
    <ol className="space-y-4 p-5">
      {[...history].reverse().map((h) => (
        <li key={h.id} className="flex gap-3">
          <span className={cn('mt-1.5 size-2.5 shrink-0 rounded-full', h.byStaff ? 'bg-brand-600' : 'bg-stone-300')} aria-hidden />
          <div className="min-w-0 text-sm">
            <p className="font-medium text-stone-900">{HISTORY_ACTION_LABEL[h.action] ?? h.action}</p>
            <p className="text-xs text-stone-500">
              {formatDateTime(h.createdAt)}
              {h.byStaff ? ' · Shree Samarth team' : h.actorName ? ` · ${h.actorName}` : ''}
            </p>
            {h.note && <p className="mt-1 text-stone-700">{h.note}</p>}
          </div>
        </li>
      ))}
    </ol>
  );
}

function DetailsForm({ business }: { business: Business }) {
  const queryClient = useQueryClient();
  const toast = useToast();
  const [form, setForm] = useState<BusinessForm>(() => businessFormFrom(business));
  const { errors, setErrors, fromError, clear } = useFormErrors<BusinessForm>();
  const resubmits = business.verificationStatus === 'INFO_REQUESTED' || business.verificationStatus === 'REJECTED';

  const save = useMutation({
    mutationFn: businessApi.update,
    onSuccess: (updated) => {
      queryClient.setQueryData(qk.myBusiness, updated);
      void queryClient.invalidateQueries({ queryKey: qk.profile });
      toast.success(resubmits ? 'Thank you. Your application is back with our team.' : 'Business details saved');
    },
    onError: (e) => fromError(e, 'Details not saved.'),
  });

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const problems = validateBusiness(form);
    if (Object.keys(problems).length) return setErrors({ ...problems, form: 'Please check the highlighted fields.' });
    save.mutate(toBusinessInput(form));
  };

  return (
    <Card>
      <CardHeader title="Business details" description="Your shop address is also used as the default delivery address." />
      <form onSubmit={submit} noValidate className="space-y-5 p-5">
        {errors.form && <FormAlert>{errors.form}</FormAlert>}
        <BusinessFields
          form={form}
          errors={errors}
          identityLocked={!business.identityEditable}
          onChange={(field, value) => {
            setForm((f) => ({ ...f, [field]: value }));
            clear(field);
          }}
        />
        <div className="flex justify-end">
          <Button type="submit" loading={save.isPending}>{resubmits ? 'Save and resubmit' : 'Save details'}</Button>
        </div>
      </form>
    </Card>
  );
}

export default function BusinessPage() {
  const query = useQuery({ queryKey: qk.myBusiness, queryFn: businessApi.mine });
  if (query.isPending) return <PageSpinner />;
  if (query.isError) return <ErrorState error={query.error} onRetry={() => query.refetch()} />;
  const { business, history } = query.data;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-semibold">{business.businessName}</h2>
          <p className="text-sm text-stone-500">Business account</p>
        </div>
        <VerificationBadge status={business.verificationStatus} />
      </div>
      <StatusPanel business={business} />
      {!business.identityEditable && business.verificationStatus === 'UNDER_REVIEW' && (
        <p className="flex items-center gap-2 text-sm text-stone-600">
          <AlertTriangle className="size-4 text-amber-600" />
          Business name, type and GST details are locked while we review them.
        </p>
      )}
      <DetailsForm key={business.id + business.verificationStatus} business={business} />
      <Card>
        <CardHeader title="Application history" />
        <HistoryList history={history} />
      </Card>
    </div>
  );
}
