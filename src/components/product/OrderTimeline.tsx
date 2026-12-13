import { Check, X } from 'lucide-react';
import type { OrderStatus } from '@/api/types';
import { cn } from '@/lib/cn';
import { ORDER_FLOW, ORDER_STATUS_LABEL } from '@/lib/format';

export function OrderTimeline({ status }: { status: OrderStatus }) {
  if (status === 'CANCELLED') {
    return (
      <div className="flex items-center gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
        <X className="size-5" /> This order was cancelled.
      </div>
    );
  }
  const afterDelivery = status === 'RETURN_REQUESTED' || status === 'RETURNED' || status === 'REFUNDED';
  const current = afterDelivery ? ORDER_FLOW.length - 1 : ORDER_FLOW.indexOf(status);
  return (
    <div className="space-y-4">
    {afterDelivery && (
      <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
        {status === 'RETURN_REQUESTED' ? 'A return is in progress for this order.' : status === 'RETURNED' ? 'The returned goods were received.' : 'This order has been refunded.'}
      </div>
    )}
    <ol className="flex items-start" aria-label="Order progress">
      {ORDER_FLOW.map((step, i) => {
        const done = i <= current;
        return (
          <li key={step} className="flex flex-1 flex-col items-center text-center" aria-current={i === current ? 'step' : undefined}>
            <div className="flex w-full items-center">
              <div className={cn('h-0.5 flex-1', i === 0 ? 'invisible' : done ? 'bg-brand-700' : 'bg-stone-200')} />
              <span className={cn('flex size-8 shrink-0 items-center justify-center rounded-full border-2 text-xs font-bold', done ? 'border-brand-700 bg-brand-700 text-white' : 'border-stone-300 bg-white text-stone-500')}>
                {done ? <Check className="size-4" /> : i + 1}
              </span>
              <div className={cn('h-0.5 flex-1', i === ORDER_FLOW.length - 1 ? 'invisible' : i < current ? 'bg-brand-700' : 'bg-stone-200')} />
            </div>
            <span className={cn('mt-2 text-xs font-medium', done ? 'text-stone-900' : 'text-stone-500')}>{ORDER_STATUS_LABEL[step]}</span>
          </li>
        );
      })}
    </ol>
    </div>
  );
}
