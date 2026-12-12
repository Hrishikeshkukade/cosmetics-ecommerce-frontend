import { useState } from 'react';
import { Link, useParams } from 'react-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft } from 'lucide-react';
import { adminApi } from '@/api/endpoints';
import type { CreditSummary } from '@/api/types';
import { errorMessage } from '@/lib/http';
import { formatPrice } from '@/lib/format';
import { useToast } from '@/lib/toast';
import { Button } from '@/components/ui/Button';
import { Badge, Card, CardHeader, PageHeader, Table } from '@/components/ui/Display';
import { Checkbox, Field, Input } from '@/components/ui/Form';
import { EmptyState, ErrorState, PageSpinner, Skeleton } from '@/components/ui/Feedback';
import { CreditView } from '@/features/credit/CreditView';

export function AdminCreditPage() {
  const q = useQuery({ queryKey: ['admin', 'credit'], queryFn: adminApi.creditList });
  return (
    <div>
      <PageHeader title="Credit accounts" description="Businesses allowed to buy now and pay later. Open a business to give it a credit limit." actions={<Link to="/admin/businesses" className="text-sm font-medium text-brand-700">Find a business</Link>} />
      {q.error ? <ErrorState error={q.error} onRetry={() => q.refetch()} /> : q.isLoading ? <Skeleton className="h-40" /> : !q.data?.length ? (
        <EmptyState title="No credit accounts yet" description="Open a business and set a credit limit to create one." />
      ) : (
        <Card>
          <Table>
            <thead><tr><th>Business</th><th className="text-right">Limit</th><th className="text-right">Outstanding</th><th className="text-right">Overdue</th><th>Terms</th><th /></tr></thead>
            <tbody>{q.data.map((c) => (
              <tr key={c.businessId}>
                <td><Link className="font-medium text-brand-800 hover:underline" to={`/admin/credit/${c.businessId}`}>{c.businessName}</Link> {!c.enabled && <Badge>Off</Badge>}</td>
                <td className="text-right">{formatPrice(c.creditLimit)}</td><td className="text-right">{formatPrice(c.outstanding)}</td>
                <td className={`text-right ${c.overdue > 0 ? 'font-semibold text-red-600' : ''}`}>{formatPrice(c.overdue)}</td>
                <td>{c.paymentTermsDays} days</td><td />
              </tr>
            ))}</tbody>
          </Table>
        </Card>
      )}
    </div>
  );
}

function Terms({ s }: { s: CreditSummary }) {
  const toast = useToast();
  const queryClient = useQueryClient();
  const [limit, setLimit] = useState(String(s.creditLimit));
  const [days, setDays] = useState(String(s.paymentTermsDays));
  const [enabled, setEnabled] = useState(s.enabled);
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const refresh = () => queryClient.invalidateQueries({ queryKey: ['admin', 'credit'] });
  const save = useMutation({ mutationFn: () => adminApi.setCredit(s.businessId, { creditLimit: Number(limit), paymentTermsDays: Number(days), enabled }), onSuccess: () => { toast.success('Credit terms saved'); void refresh(); }, onError: (e) => toast.error('Not saved', errorMessage(e)) });
  const pay = useMutation({ mutationFn: () => adminApi.recordCreditPayment(s.businessId, Number(amount), note), onSuccess: () => { toast.success('Payment recorded'); setAmount(''); setNote(''); void refresh(); }, onError: (e) => toast.error('Not recorded', errorMessage(e)) });
  return (
    <div className="grid gap-6 md:grid-cols-2">
      <Card>
        <CardHeader title="Credit terms" description="Changing the limit never changes existing balances." />
        <div className="space-y-4 p-5">
          <Field label="Credit limit (₹)">{(p) => <Input {...p} type="number" min={0} value={limit} onChange={(e) => setLimit(e.target.value)} />}</Field>
          <Field label="Payment terms (days)">{(p) => <Input {...p} type="number" min={0} max={365} value={days} onChange={(e) => setDays(e.target.value)} />}</Field>
          <Checkbox label="Credit enabled" checked={enabled} onChange={(e) => setEnabled(e.target.checked)} />
          <Button loading={save.isPending} onClick={() => save.mutate()}>Save terms</Button>
        </div>
      </Card>
      <Card>
        <CardHeader title="Record a payment" description={`Outstanding now ${formatPrice(s.outstanding)}`} />
        <div className="space-y-4 p-5">
          <Field label="Amount received (₹)">{(p) => <Input {...p} type="number" min={0.01} step="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} />}</Field>
          <Field label="Note (cheque no., UPI ref…)">{(p) => <Input {...p} maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} />}</Field>
          <Button loading={pay.isPending} disabled={!Number(amount)} onClick={() => pay.mutate()}>Record payment</Button>
        </div>
      </Card>
    </div>
  );
}

export function AdminCreditDetailPage() {
  const businessId = Number(useParams().businessId);
  const q = useQuery({ queryKey: ['admin', 'credit', businessId], queryFn: () => adminApi.credit(businessId), retry: false });
  const missing = (q.error as { status?: number } | null)?.status === 404;
  return (
    <div className="space-y-6">
      <Link to="/admin/credit" className="inline-flex items-center gap-1 text-sm font-medium text-stone-600 hover:text-stone-900"><ArrowLeft className="size-4" /> Credit accounts</Link>
      {q.isLoading ? <PageSpinner /> : missing ? (
        <div className="space-y-4">
          <EmptyState title="No credit account yet" description="Set a limit below to create one." />
          <Terms s={{ businessId, businessName: '', enabled: true, creditLimit: 0, outstanding: 0, available: 0, overdue: 0, paymentTermsDays: 30 }} />
        </div>
      ) : q.error || !q.data ? <ErrorState error={q.error} onRetry={() => q.refetch()} /> : (
        <>
          <PageHeader title={q.data.summary.businessName} description="Credit account" />
          <CreditView view={q.data} />
          <Terms key={`${q.data.summary.creditLimit}-${q.data.summary.paymentTermsDays}-${q.data.summary.enabled}`} s={q.data.summary} />
        </>
      )}
    </div>
  );
}
