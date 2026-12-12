import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Undo2 } from 'lucide-react';
import { adminApi } from '@/api/endpoints';
import type { ReturnRequest, ReturnStatus } from '@/api/types';
import { errorMessage } from '@/lib/http';
import { formatDate, formatPrice, RETURN_REASON_LABEL, RETURN_STATUS_LABEL } from '@/lib/format';
import { useToast } from '@/lib/toast';
import { Button } from '@/components/ui/Button';
import { Card, CardHeader, PageHeader, Table } from '@/components/ui/Display';
import { Checkbox, Field, Input, Select, Textarea } from '@/components/ui/Form';
import { Pagination } from '@/components/ui/Controls';
import { EmptyState, ErrorState, PageSpinner, Skeleton } from '@/components/ui/Feedback';
import { Modal } from '@/components/ui/Overlay';
import { ReturnHistory, ReturnStatusBadge } from '@/features/returns/returnUi';

export function AdminReturnsPage() {
  const [status, setStatus] = useState<ReturnStatus | ''>('');
  const [page, setPage] = useState(0);
  const q = useQuery({ queryKey: ['admin', 'returns', status, page], queryFn: () => adminApi.returns(status || undefined, page), placeholderData: keepPreviousData });
  return (
    <div>
      <PageHeader title="Returns" description="Review return requests, receive the goods and refund." />
      <div className="mb-4 max-w-xs">
        <Select aria-label="Filter by status" value={status} onChange={(e) => { setStatus(e.target.value as ReturnStatus | ''); setPage(0); }}>
          <option value="">All statuses</option>
          {Object.entries(RETURN_STATUS_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </Select>
      </div>
      {q.error ? <ErrorState error={q.error} onRetry={() => q.refetch()} /> : q.isLoading ? <Skeleton className="h-40" /> : !q.data?.content.length ? (
        <EmptyState icon={<Undo2 className="size-6" />} title="No returns" description="Nothing matches this filter." />
      ) : (
        <Card>
          <Table>
            <thead><tr><th>Return</th><th>Order</th><th>Customer</th><th>Reason</th><th>Date</th><th>Status</th></tr></thead>
            <tbody>
              {q.data.content.map((r) => (
                <tr key={r.id}>
                  <td><Link className="font-medium text-brand-800 hover:underline" to={`/admin/returns/${r.id}`}>{r.returnNumber}</Link></td>
                  <td>{r.orderNumber}</td><td>{r.customer}</td><td>{RETURN_REASON_LABEL[r.reason]}</td><td>{formatDate(r.createdAt)}</td>
                  <td><ReturnStatusBadge status={r.status} /></td>
                </tr>
              ))}
            </tbody>
          </Table>
          <Pagination page={q.data.number} totalPages={q.data.totalPages} onChange={setPage} />
        </Card>
      )}
    </div>
  );
}

type Dialog = null | { kind: 'request-evidence' | 'reject' | 'approve' } | { kind: 'receive' } | { kind: 'refund' };

export function AdminReturnDetailPage() {
  const id = Number(useParams().id);
  const toast = useToast();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [dialog, setDialog] = useState<Dialog>(null);
  const [note, setNote] = useState('');
  const [amount, setAmount] = useState('');
  const [lines, setLines] = useState<Record<number, { restock: boolean; expiry: string }>>({});
  const q = useQuery({ queryKey: ['admin', 'returns', 'one', id], queryFn: () => adminApi.returnById(id) });

  const done = (r: ReturnRequest, msg: string) => {
    queryClient.setQueryData(['admin', 'returns', 'one', id], r);
    queryClient.invalidateQueries({ queryKey: ['admin'] });
    setDialog(null); setNote(''); setAmount('');
    toast.success(msg);
  };
  const fail = (e: unknown) => toast.error('Not done', errorMessage(e));
  const act = useMutation({ mutationFn: (a: 'request-evidence' | 'approve' | 'reject') => adminApi.returnAction(id, a, note.trim()), onSuccess: (r) => done(r, 'Updated'), onError: fail });
  const receive = useMutation({
    mutationFn: (r: ReturnRequest) => adminApi.receiveReturn(id, r.items.map((i) => ({ returnItemId: i.id, restock: lines[i.id]?.restock ?? false, expiryDate: lines[i.id]?.restock ? lines[i.id]?.expiry || undefined : undefined }))),
    onSuccess: (r) => done(r, 'Goods received'), onError: fail,
  });
  const refund = useMutation({ mutationFn: () => adminApi.refundReturn(id, amount ? Number(amount) : undefined, note.trim()), onSuccess: (r) => { done(r, 'Refund issued'); void navigate(0); }, onError: fail });

  if (q.isLoading) return <PageSpinner />;
  if (q.error || !q.data) return <ErrorState error={q.error} onRetry={() => q.refetch()} />;
  const r = q.data;
  const kind = dialog?.kind;

  const actions: { label: string; kind: NonNullable<Dialog>['kind']; primary?: boolean }[] =
    r.status === 'REQUESTED' ? [{ label: 'Approve', kind: 'approve', primary: true }, { label: 'Ask for details', kind: 'request-evidence' }, { label: 'Reject', kind: 'reject' }]
    : r.status === 'EVIDENCE_REQUESTED' ? [{ label: 'Reject', kind: 'reject' }]
    : r.status === 'APPROVED' ? [{ label: 'Goods received', kind: 'receive', primary: true }]
    : r.status === 'RECEIVED' ? [{ label: 'Issue refund', kind: 'refund', primary: true }] : [];

  return (
    <div className="space-y-6">
      <Link to="/admin/returns" className="inline-flex items-center gap-1 text-sm font-medium text-stone-600 hover:text-stone-900"><ArrowLeft className="size-4" /> Returns</Link>
      <Card>
        <CardHeader
          title={<span className="flex flex-wrap items-center gap-2">Return {r.returnNumber} <ReturnStatusBadge status={r.status} /></span>}
          description={<>{r.customer} · order <Link className="font-medium text-brand-700" to={`/admin/orders/${r.orderId}`}>{r.orderNumber}</Link> · {RETURN_REASON_LABEL[r.reason]}</>}
          action={<div className="flex flex-wrap gap-2">{actions.map((a) => <Button key={a.kind} size="sm" variant={a.primary ? 'primary' : 'outline'} onClick={() => { setNote(''); setDialog({ kind: a.kind } as Dialog); }}>{a.label}</Button>)}</div>}
        />
        <div className="space-y-3 px-5 py-4 text-sm">
          {r.description && <p className="whitespace-pre-line">{r.description}</p>}
          {r.adminNote && <p className="rounded-lg bg-stone-50 p-3"><b>Last note: </b>{r.adminNote}</p>}
          {r.refundAmount != null && <p className="font-semibold text-emerald-700">Refunded {formatPrice(r.refundAmount)}{r.refundMethod ? ` via ${r.refundMethod}` : ''}</p>}
        </div>
        <Table>
          <thead><tr><th>Product</th><th className="text-right">Qty</th><th className="text-right">Value</th><th>Stock</th></tr></thead>
          <tbody>{r.items.map((i) => (
            <tr key={i.id}><td>{i.productName}</td><td className="text-right">{i.quantity}</td><td className="text-right">{formatPrice(i.unitPrice * i.quantity)}</td><td>{r.status === 'RECEIVED' || r.status === 'REFUNDED' ? (i.restock ? 'Restocked' : 'Discarded') : '–'}</td></tr>
          ))}</tbody>
        </Table>
        <p className="border-t border-stone-100 px-5 py-3 text-sm text-stone-600">Maximum refund: <b>{formatPrice(r.maxRefund)}</b></p>
      </Card>
      <Card className="p-5"><h3 className="mb-3 font-semibold">History</h3><ReturnHistory history={r.history} /></Card>

      <Modal
        open={kind === 'approve' || kind === 'reject' || kind === 'request-evidence'} onClose={() => setDialog(null)}
        title={kind === 'approve' ? 'Approve return' : kind === 'reject' ? 'Reject return' : 'Ask for more details'}
        description="The note is shown to the customer."
        footer={<><Button variant="outline" onClick={() => setDialog(null)}>Close</Button>
          <Button loading={act.isPending} disabled={kind !== 'approve' && !note.trim()} onClick={() => act.mutate(kind as 'approve' | 'reject' | 'request-evidence')}>Confirm</Button></>}
      >
        <Field label={kind === 'approve' ? 'Note (optional)' : 'Note'}>{(p) => <Textarea {...p} rows={3} maxLength={1000} value={note} onChange={(e) => setNote(e.target.value)} />}</Field>
      </Modal>

      <Modal
        open={kind === 'receive'} onClose={() => setDialog(null)} title="Goods received" size="lg"
        description="For each line choose: back into stock (needs the expiry date on the pack) or discard."
        footer={<><Button variant="outline" onClick={() => setDialog(null)}>Close</Button><Button loading={receive.isPending} onClick={() => receive.mutate(r)}>Save</Button></>}
      >
        <ul className="space-y-3">{r.items.map((i) => {
          const l = lines[i.id] ?? { restock: false, expiry: '' };
          return (
            <li key={i.id} className="flex flex-wrap items-center gap-3 rounded-xl border border-stone-200 p-3 text-sm">
              <span className="min-w-0 flex-1">{i.productName} × {i.quantity}</span>
              <Checkbox label="Restock" checked={l.restock} onChange={(e) => setLines((m) => ({ ...m, [i.id]: { ...l, restock: e.target.checked } }))} />
              {l.restock && <Input type="date" aria-label={`Expiry date for ${i.productName}`} className="w-40" value={l.expiry} onChange={(e) => setLines((m) => ({ ...m, [i.id]: { ...l, expiry: e.target.value } }))} />}
            </li>
          );
        })}</ul>
      </Modal>

      <Modal
        open={kind === 'refund'} onClose={() => setDialog(null)} title="Issue refund"
        description={`Goes back through the order's payment method. Up to ${formatPrice(r.maxRefund)}.`}
        footer={<><Button variant="outline" onClick={() => setDialog(null)}>Close</Button><Button loading={refund.isPending} onClick={() => refund.mutate()}>Refund</Button></>}
      >
        <div className="space-y-4">
          <Field label="Amount" hint="Leave empty to refund the full amount.">{(p) => <Input {...p} type="number" min={0.01} step="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} />}</Field>
          <Field label="Note (optional)">{(p) => <Textarea {...p} rows={2} maxLength={1000} value={note} onChange={(e) => setNote(e.target.value)} />}</Field>
        </div>
      </Modal>
    </div>
  );
}
