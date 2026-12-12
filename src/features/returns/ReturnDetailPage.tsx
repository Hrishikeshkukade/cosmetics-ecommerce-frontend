import { useState } from 'react';
import { Link, useParams } from 'react-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft } from 'lucide-react';
import { customerApi } from '@/api/endpoints';
import { errorMessage } from '@/lib/http';
import { formatPrice, RETURN_REASON_LABEL } from '@/lib/format';
import { useToast } from '@/lib/toast';
import { Button } from '@/components/ui/Button';
import { Card, CardHeader } from '@/components/ui/Display';
import { Field, Textarea } from '@/components/ui/Form';
import { ErrorState, PageSpinner } from '@/components/ui/Feedback';
import { useConfirm } from '@/components/ui/Overlay';
import { ReturnHistory, ReturnStatusBadge } from './returnUi';

export default function ReturnDetailPage() {
  const id = Number(useParams().id);
  const toast = useToast();
  const confirm = useConfirm();
  const queryClient = useQueryClient();
  const [note, setNote] = useState('');
  const q = useQuery({ queryKey: ['returns', id], queryFn: () => customerApi.returnById(id) });
  const done = (r: Awaited<ReturnType<typeof customerApi.returnById>>) => {
    queryClient.setQueryData(['returns', id], r);
    queryClient.invalidateQueries({ queryKey: ['returns', 'mine'] });
  };
  const cancel = useMutation({ mutationFn: () => customerApi.cancelReturn(id), onSuccess: (r) => { done(r); toast.success('Return cancelled'); }, onError: (e) => toast.error('Could not cancel', errorMessage(e)) });
  const respond = useMutation({ mutationFn: () => customerApi.respondReturn(id, note.trim()), onSuccess: (r) => { done(r); setNote(''); toast.success('Reply sent'); }, onError: (e) => toast.error('Could not send', errorMessage(e)) });

  if (q.isLoading) return <PageSpinner />;
  if (q.error || !q.data) return <ErrorState error={q.error} onRetry={() => q.refetch()} />;
  const r = q.data;
  const open = r.status === 'REQUESTED' || r.status === 'EVIDENCE_REQUESTED' || r.status === 'APPROVED';

  return (
    <div className="space-y-6">
      <Link to="/account/returns" className="inline-flex items-center gap-1 text-sm font-medium text-stone-600 hover:text-stone-900"><ArrowLeft className="size-4" /> All returns</Link>
      <Card>
        <CardHeader
          title={<span className="flex flex-wrap items-center gap-2">Return {r.returnNumber} <ReturnStatusBadge status={r.status} /></span>}
          description={<>For order <Link className="font-medium text-brand-700" to={`/account/orders/${r.orderId}`}>{r.orderNumber}</Link> · {RETURN_REASON_LABEL[r.reason]}</>}
          action={open && <Button variant="outline" size="sm" loading={cancel.isPending} onClick={async () => { if (await confirm({ title: 'Cancel this return?', description: 'The order stays as delivered.', confirmLabel: 'Cancel return' })) cancel.mutate(); }}>Cancel return</Button>}
        />
        <div className="space-y-4 px-5 py-4 text-sm">
          {r.description && <p className="whitespace-pre-line text-stone-700">{r.description}</p>}
          {r.adminNote && <p className="rounded-lg bg-stone-50 p-3 text-stone-700"><span className="font-semibold">Our team: </span>{r.adminNote}</p>}
          {r.status === 'APPROVED' && <p className="rounded-lg bg-blue-50 p-3 text-blue-900">Approved. Please send the goods back; we refund once they reach us.</p>}
          {r.refundAmount != null && <p className="font-semibold text-emerald-700">Refunded {formatPrice(r.refundAmount)}{r.refundMethod ? ` (${r.refundMethod})` : ''}</p>}
        </div>
        <ul className="divide-y divide-stone-100 border-t border-stone-100">
          {r.items.map((i) => (
            <li key={i.id} className="flex justify-between px-5 py-3 text-sm"><span>{i.productName} × {i.quantity}</span><span>{formatPrice(i.unitPrice * i.quantity)}</span></li>
          ))}
        </ul>
      </Card>
      {r.status === 'EVIDENCE_REQUESTED' && (
        <Card className="space-y-3 p-5">
          <p className="font-semibold">We need more details</p>
          <Field label="Your reply" hint="Describe the problem, e.g. batch number, damage seen. Photos can be shared in the support chat.">
            {(p) => <Textarea {...p} rows={3} maxLength={1000} value={note} onChange={(e) => setNote(e.target.value)} />}
          </Field>
          <Button loading={respond.isPending} disabled={!note.trim()} onClick={() => respond.mutate()}>Send reply</Button>
        </Card>
      )}
      <Card className="p-5"><h3 className="mb-3 font-semibold">History</h3><ReturnHistory history={r.history} /></Card>
    </div>
  );
}
