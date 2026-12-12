import type { OrderHistoryEntry } from '@/api/types';
import { formatDateTime, ORDER_STATUS_LABEL } from '@/lib/format';

/** Who moved the order to which status, and when (read from the append-only history). */
export function StatusHistory({ history }: { history?: OrderHistoryEntry[] | null }) {
  if (!history?.length) return null;
  return (
    <ol className="space-y-3 border-l-2 border-stone-200 pl-4" aria-label="Order history">
      {[...history].reverse().map((h, i) => (
        <li key={i} className="relative text-sm">
          <span className="absolute -left-[21px] top-1.5 size-2.5 rounded-full bg-brand-700" />
          <p className="font-medium text-stone-900">{ORDER_STATUS_LABEL[h.to] ?? h.to}</p>
          <p className="text-xs text-stone-500">{formatDateTime(h.at)}{h.changedBy ? ` · ${h.changedBy}` : ''}</p>
          {h.reason && <p className="mt-0.5 text-stone-600">{h.reason}</p>}
        </li>
      ))}
    </ol>
  );
}
