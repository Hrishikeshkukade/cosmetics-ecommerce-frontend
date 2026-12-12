import type { ReturnStatus, ReturnStep } from '@/api/types';
import { Badge } from '@/components/ui/Display';
import { formatDateTime, RETURN_STATUS_LABEL } from '@/lib/format';

const tone: Record<ReturnStatus, 'warning' | 'info' | 'success' | 'danger' | 'neutral' | 'accent'> = {
  REQUESTED: 'warning', EVIDENCE_REQUESTED: 'accent', APPROVED: 'info', REJECTED: 'danger', RECEIVED: 'info', REFUNDED: 'success', CANCELLED: 'neutral',
};

export function ReturnStatusBadge({ status }: { status: ReturnStatus }) {
  return <Badge tone={tone[status]}>{RETURN_STATUS_LABEL[status]}</Badge>;
}

export function ReturnHistory({ history }: { history?: ReturnStep[] | null }) {
  if (!history?.length) return null;
  return (
    <ol className="space-y-3 border-l-2 border-stone-200 pl-4" aria-label="Return history">
      {[...history].reverse().map((h, i) => (
        <li key={i} className="relative text-sm">
          <span className="absolute -left-[21px] top-1.5 size-2.5 rounded-full bg-brand-700" />
          <p className="font-medium">{RETURN_STATUS_LABEL[h.to]}</p>
          <p className="text-xs text-stone-500">{formatDateTime(h.at)}{h.changedBy ? ` · ${h.changedBy}` : ''}</p>
          {h.note && <p className="mt-0.5 text-stone-600">{h.note}</p>}
        </li>
      ))}
    </ol>
  );
}
