import type { CreditAccountView } from '@/api/types';
import { formatDate, formatDateTime, formatPrice } from '@/lib/format';
import { Badge, StatCard, Table } from '@/components/ui/Display';

const LABEL = { CHARGE: 'Order charge', PAYMENT: 'Payment received', REFUND: 'Refund', ADJUSTMENT: 'Adjustment' } as const;

/** Numbers + ledger, shared by the business's own page and the admin page. */
export function CreditView({ view }: { view: CreditAccountView }) {
  const s = view.summary;
  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Credit limit" value={formatPrice(s.creditLimit)} hint={`${s.paymentTermsDays}-day terms${s.enabled ? '' : ' · switched off'}`} />
        <StatCard label="Outstanding" value={formatPrice(s.outstanding)} tone="accent" />
        <StatCard label="Available" value={formatPrice(s.available)} tone="success" />
        <StatCard label="Overdue" value={formatPrice(s.overdue)} tone={s.overdue > 0 ? 'danger' : 'neutral'} />
      </div>
      <div className="overflow-hidden rounded-2xl border border-stone-200 bg-white">
        <Table>
          <thead><tr><th>Date</th><th>Entry</th><th>Order</th><th>Due</th><th>Note</th><th className="text-right">Amount</th></tr></thead>
          <tbody>
            {view.transactions.content.map((t) => (
              <tr key={t.id}>
                <td className="whitespace-nowrap">{formatDateTime(t.createdAt)}</td>
                <td><Badge tone={t.amount > 0 ? 'warning' : 'success'}>{LABEL[t.type]}</Badge></td>
                <td>{t.orderNumber ?? '–'}</td>
                <td>{t.dueDate ? formatDate(t.dueDate) : '–'}</td>
                <td className="max-w-48 truncate">{t.note ?? ''}</td>
                <td className="text-right font-semibold">{t.amount > 0 ? '+' : '−'}{formatPrice(Math.abs(t.amount))}</td>
              </tr>
            ))}
            {!view.transactions.content.length && <tr><td colSpan={6} className="py-8 text-center text-stone-500">No entries yet.</td></tr>}
          </tbody>
        </Table>
      </div>
      <p className="text-xs text-stone-500">Positive amounts add to what is owed; negative amounts reduce it. The ledger cannot be edited.</p>
    </div>
  );
}
