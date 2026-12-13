import { useState, type ReactNode } from 'react';
import { Link, useParams } from 'react-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Ban, CheckCircle2, FileQuestion, Mail, Phone, RotateCcw, Search, XCircle } from 'lucide-react';
import { adminApi } from '@/api/endpoints';
import type { AccountStatus, AdminBusiness, ReviewAction } from '@/api/types';
import { BUSINESS_TYPE_LABEL, formatDate, formatDateTime, HISTORY_ACTION_LABEL } from '@/lib/format';
import { errorMessage } from '@/lib/http';
import { useToast } from '@/lib/toast';
import { cn } from '@/lib/cn';
import { Button } from '@/components/ui/Button';
import { Card, CardHeader, PageHeader, VerificationBadge } from '@/components/ui/Display';
import { Field, Select, Textarea } from '@/components/ui/Form';
import { ErrorState, PageSpinner } from '@/components/ui/Feedback';
import { Modal } from '@/components/ui/Overlay';
import { businessStatsKey } from './businessStats';

interface ActionDef {
  action: ReviewAction;
  label: string;
  icon: ReactNode;
  variant: 'primary' | 'outline' | 'danger' | 'secondary';
  /** Shown to the business; required for actions that block or ask them for something. */
  note?: { required: boolean; label: string; hint: string };
  done: string;
}

const ACTIONS: Record<ReviewAction, ActionDef> = {
  'start-review': { action: 'start-review', label: 'Start review', icon: <Search className="size-4" />, variant: 'secondary', done: 'Marked as under review' },
  approve: {
    action: 'approve', label: 'Approve', icon: <CheckCircle2 className="size-4" />, variant: 'primary', done: 'Business approved. They can order now.',
    note: { required: false, label: 'Note (optional)', hint: 'Kept in the history.' },
  },
  'request-info': {
    action: 'request-info', label: 'Ask for more details', icon: <FileQuestion className="size-4" />, variant: 'outline', done: 'Request sent to the business',
    note: { required: true, label: 'What do you need?', hint: 'Shown to the business on their account and in the email.' },
  },
  reject: {
    action: 'reject', label: 'Reject', icon: <XCircle className="size-4" />, variant: 'danger', done: 'Application rejected',
    note: { required: true, label: 'Reason', hint: 'Shown to the business. They can correct their details and apply again.' },
  },
  suspend: {
    action: 'suspend', label: 'Suspend', icon: <Ban className="size-4" />, variant: 'danger', done: 'Business suspended. New orders are blocked.',
    note: { required: true, label: 'Reason', hint: 'Shown to the business.' },
  },
  reinstate: {
    action: 'reinstate', label: 'Reactivate', icon: <RotateCcw className="size-4" />, variant: 'primary', done: 'Business reactivated',
    note: { required: false, label: 'Note (optional)', hint: 'Kept in the history.' },
  },
};

/** Mirrors the server's allowed moves (Business.Action); the server still decides. */
const AVAILABLE: Record<AccountStatus, ReviewAction[]> = {
  PENDING: ['approve', 'start-review', 'request-info', 'reject'],
  UNDER_REVIEW: ['approve', 'request-info', 'reject'],
  INFO_REQUESTED: ['approve', 'reject'],
  REJECTED: ['approve'],
  APPROVED: ['suspend'],
  SUSPENDED: ['reinstate'],
};

function Detail({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <dt className="text-xs font-medium uppercase tracking-wide text-stone-500">{label}</dt>
      <dd className="mt-1 text-sm text-stone-900">{children || <span className="text-stone-500">Not given</span>}</dd>
    </div>
  );
}

function DecisionCard({ data }: { data: AdminBusiness }) {
  const queryClient = useQueryClient();
  const toast = useToast();
  const [open, setOpen] = useState<ActionDef | null>(null);
  const [note, setNote] = useState('');
  const [noteError, setNoteError] = useState<string>();
  const b = data.business;

  const act = useMutation({
    mutationFn: ({ def, note }: { def: ActionDef; note?: string }) => adminApi.reviewBusiness(b.id, def.action, note),
    onSuccess: (updated, { def }) => {
      queryClient.setQueryData(['admin', 'business', b.id], updated);
      void queryClient.invalidateQueries({ queryKey: ['admin', 'businesses'] });
      void queryClient.invalidateQueries({ queryKey: businessStatsKey });
      setOpen(null);
      setNote('');
      toast.success(def.done);
    },
    onError: (e) => toast.error('Not saved', errorMessage(e)),
  });

  const start = (def: ActionDef) => {
    if (!def.note) return act.mutate({ def });
    setNote('');
    setNoteError(undefined);
    setOpen(def);
  };

  const confirm = () => {
    if (!open) return;
    if (open.note?.required && !note.trim()) return setNoteError('Please write a short note for the business');
    act.mutate({ def: open, note: note.trim() || undefined });
  };

  return (
    <Card>
      <CardHeader title="Decision" description={b.reviewedAt ? `Last reviewed ${formatDateTime(b.reviewedAt)}` : 'Not reviewed yet'} />
      <div className="space-y-3 p-5">
        {b.statusNote && (
          <div className="rounded-lg bg-stone-50 p-3 text-sm">
            <p className="text-xs font-semibold uppercase tracking-wide text-stone-500">Current message to the business</p>
            <p className="mt-1 text-stone-800">{b.statusNote}</p>
          </div>
        )}
        <div className="flex flex-col gap-2">
          {AVAILABLE[b.verificationStatus].map((key) => {
            const def = ACTIONS[key];
            return (
              <Button key={key} variant={def.variant} icon={def.icon} className="w-full justify-start"
                loading={act.isPending && act.variables?.def.action === key && !def.note} onClick={() => start(def)}>
                {def.label}
              </Button>
            );
          })}
        </div>
      </div>
      <Modal
        open={!!open}
        onClose={() => setOpen(null)}
        title={`${open?.label ?? ''}: ${b.businessName}`}
        footer={
          <>
            <Button variant="outline" onClick={() => setOpen(null)}>Cancel</Button>
            <Button variant={open?.variant === 'danger' ? 'danger' : 'primary'} loading={act.isPending} onClick={confirm}>{open?.label}</Button>
          </>
        }
      >
        {open?.note && (
          <Field label={open.note.label} required={open.note.required} hint={open.note.hint} error={noteError}>
            {(p) => <Textarea {...p} rows={3} maxLength={500} value={note} autoFocus onChange={(e) => { setNote(e.target.value); setNoteError(undefined); }} />}
          </Field>
        )}
      </Modal>
    </Card>
  );
}

function TierCard({ data }: { data: AdminBusiness }) {
  const queryClient = useQueryClient();
  const toast = useToast();
  const tiers = useQuery({ queryKey: ['admin', 'tiers'], queryFn: adminApi.tiers });
  const current = data.business.priceTierId ?? tiers.data?.find((t) => t.isDefault)?.id;
  const [choice, setChoice] = useState<number | undefined>();
  const selected = choice ?? current;

  const save = useMutation({
    mutationFn: (tierId: number) => adminApi.assignTier(data.business.id, tierId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['admin', 'business', data.business.id] });
      void queryClient.invalidateQueries({ queryKey: ['admin', 'tiers'] });
      setChoice(undefined);
      toast.success('Price tier updated');
    },
    onError: (e) => toast.error('Not saved', errorMessage(e)),
  });

  return (
    <Card>
      <CardHeader title="Price tier" description="Decides the business's discount once approved." />
      <div className="space-y-3 p-5">
        <Field label="Tier">
          {(p) => (
            <Select {...p} value={selected ?? ''} disabled={!tiers.data} onChange={(e) => setChoice(Number(e.target.value))}>
              {tiers.data?.map((t) => (
                <option key={t.id} value={t.id}>{t.name} ({Number(t.discountPercent)}% off){t.isDefault ? ' · default' : ''}</option>
              ))}
            </Select>
          )}
        </Field>
        <Button className="w-full" variant="outline" disabled={!selected || selected === current} loading={save.isPending}
          onClick={() => selected && save.mutate(selected)}>
          Save tier
        </Button>
        <Link to="/admin/pricing" className="block text-center text-xs font-medium text-brand-700 hover:underline">Manage tiers and discounts</Link>
        <Link to={`/admin/credit/${data.business.id}`} className="block text-center text-xs font-medium text-brand-700 hover:underline">Credit account &amp; limit</Link>
      </div>
    </Card>
  );
}

export default function BusinessDetailPage() {
  const id = Number(useParams().id);
  const query = useQuery({ queryKey: ['admin', 'business', id], queryFn: () => adminApi.business(id), enabled: id > 0 });
  if (query.isPending) return <PageSpinner />;
  if (query.isError) return <ErrorState error={query.error} onRetry={() => query.refetch()} />;
  const { business: b, owner, history } = query.data;

  return (
    <>
      <PageHeader
        breadcrumb={<Link to="/admin/businesses" className="inline-flex items-center gap-1 hover:text-stone-800"><ArrowLeft className="size-4" />Businesses</Link>}
        title={b.businessName}
        description={<span className="inline-flex items-center gap-2"><VerificationBadge status={b.verificationStatus} />{BUSINESS_TYPE_LABEL[b.businessType]} · applied {formatDate(b.submittedAt)}</span>}
      />
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="space-y-6">
          <Card>
            <CardHeader title="Business details" description="Check these against the GST portal or the shop's documents." />
            <dl className="grid gap-5 p-5 sm:grid-cols-2">
              <Detail label="Business name">{b.businessName}</Detail>
              <Detail label="Type">{BUSINESS_TYPE_LABEL[b.businessType]}</Detail>
              <Detail label="GSTIN">{b.gstin && <span className="font-mono">{b.gstin}</span>}</Detail>
              <Detail label="Registration no.">{b.registrationNumber}</Detail>
              <Detail label="Address">{b.address && <>{b.address}<br />{b.city}, {b.state} {b.pincode}</>}</Detail>
            </dl>
          </Card>
          {owner && (
            <Card>
              <CardHeader title="Owner" />
              <dl className="grid gap-5 p-5 sm:grid-cols-2">
                <Detail label="Name">{owner.firstName} {owner.lastName} <span className="text-stone-500">@{owner.username}</span></Detail>
                <Detail label="Member since">{formatDate(owner.createdAt)}</Detail>
                <Detail label="Email"><a href={`mailto:${owner.email}`} className="inline-flex items-center gap-1.5 text-brand-700 hover:underline"><Mail className="size-4" />{owner.email}</a></Detail>
                <Detail label="Mobile">{owner.phoneNumber && <a href={`tel:${owner.phoneNumber}`} className="inline-flex items-center gap-1.5 text-brand-700 hover:underline"><Phone className="size-4" />{owner.phoneNumber}</a>}</Detail>
              </dl>
            </Card>
          )}
          <Card>
            <CardHeader title="History" description="Every decision and change, newest first." />
            <ol className="space-y-4 p-5">
              {[...history].reverse().map((h) => (
                <li key={h.id} className="flex gap-3">
                  <span className={cn('mt-1.5 size-2.5 shrink-0 rounded-full', h.byStaff ? 'bg-brand-600' : 'bg-stone-300')} aria-hidden />
                  <div className="min-w-0 text-sm">
                    <p className="font-medium">{HISTORY_ACTION_LABEL[h.action] ?? h.action}</p>
                    <p className="text-xs text-stone-500">{formatDateTime(h.createdAt)}{h.actorName ? ` · ${h.actorName}` : ''}{!h.byStaff && h.actorName ? ' (business)' : ''}</p>
                    {h.note && <p className="mt-1 text-stone-700">{h.note}</p>}
                  </div>
                </li>
              ))}
            </ol>
          </Card>
        </div>
        <div className="space-y-6">
          <DecisionCard key={b.verificationStatus} data={query.data} />
          <TierCard key={b.priceTierId ?? 'default'} data={query.data} />
        </div>
      </div>
    </>
  );
}
