import { Link } from 'react-router';
import type { StockMovement } from '@/api/types';
import { formatDateTime, formatNumber } from '@/lib/format';
import { cn } from '@/lib/cn';
import { Badge, Table } from '@/components/ui/Display';
import { MOVEMENT_LABEL, MOVEMENT_TONE, REASON_LABEL, signed } from './inventory';

/** Stock history rows. `showProduct` adds the product column (the shop-wide history). */
export function MovementTable({ movements, showProduct, dim }: { movements: StockMovement[]; showProduct?: boolean; dim?: boolean }) {
  return (
    <Table className={dim ? 'opacity-60' : undefined}>
      <thead>
        <tr>
          <th>When</th>
          {showProduct && <th>Product</th>}
          <th>What</th>
          <th>Batch</th>
          <th className="text-right">Change</th>
          <th className="text-right">Stock after</th>
          <th>Details</th>
        </tr>
      </thead>
      <tbody>
        {movements.map((m) => (
          <tr key={m.id}>
            <td className="whitespace-nowrap text-stone-500">{formatDateTime(m.createdAt)}</td>
            {showProduct && (
              <td>
                <Link to={`/admin/products/${m.productId}/stock`} className="font-medium hover:text-brand-800">{m.productName}</Link>
                <p className="font-mono text-xs text-stone-500">{m.sku}</p>
              </td>
            )}
            <td><Badge tone={MOVEMENT_TONE[m.type]}>{MOVEMENT_LABEL[m.type]}</Badge></td>
            <td className="font-mono text-xs">{m.batchNumber ?? '—'}</td>
            <td className={cn('text-right font-semibold tabular-nums', m.quantity > 0 ? 'text-emerald-700' : 'text-red-600')}>{signed(m.quantity)}</td>
            <td className="text-right tabular-nums">{formatNumber(m.balanceAfter)}</td>
            <td className="max-w-xs text-sm text-stone-600">
              {m.reference && (
                <Link to={`/admin/orders/by-number/${encodeURIComponent(m.reference)}`} className="font-medium text-brand-800 hover:underline">{m.reference}</Link>
              )}
              {m.reason && <span className="font-medium">{REASON_LABEL[m.reason]}</span>}
              {m.note && <span className="block truncate text-stone-500" title={m.note}>{m.note}</span>}
              {m.actorName && <span className="block text-xs text-stone-500">by {m.actorName}</span>}
            </td>
          </tr>
        ))}
      </tbody>
    </Table>
  );
}
