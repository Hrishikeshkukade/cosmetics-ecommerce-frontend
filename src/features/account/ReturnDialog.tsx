import { useState } from 'react';
import { useNavigate } from 'react-router';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { customerApi } from '@/api/endpoints';
import type { Order, ReturnReason } from '@/api/types';
import { errorMessage } from '@/lib/http';
import { RETURN_REASON_LABEL } from '@/lib/format';
import { useToast } from '@/lib/toast';
import { Button } from '@/components/ui/Button';
import { Field, FormAlert, Input, Select, Textarea } from '@/components/ui/Form';
import { Modal } from '@/components/ui/Overlay';

/** Pick how many units of each delivered line to send back, and why. The server checks the window and the quantities. */
export function ReturnDialog({ order, open, onClose }: { order: Order; open: boolean; onClose: () => void }) {
  const [qty, setQty] = useState<Record<number, number>>({});
  const [reason, setReason] = useState<ReturnReason>('DAMAGED_PRODUCT');
  const [description, setDescription] = useState('');
  const [error, setError] = useState('');
  const navigate = useNavigate();
  const toast = useToast();
  const queryClient = useQueryClient();

  const items = order.orderItems.map((i) => ({ orderItemId: i.id, quantity: qty[i.id] ?? 0 })).filter((i) => i.quantity > 0);

  const submit = useMutation({
    mutationFn: () => customerApi.createReturn({ orderId: order.id, reason, description: description.trim() || undefined, items }),
    onSuccess: (r) => {
      queryClient.invalidateQueries({ queryKey: ['orders'] });
      queryClient.invalidateQueries({ queryKey: ['returns'] });
      toast.success('Return requested', `Reference ${r.returnNumber}`);
      navigate(`/account/returns/${r.id}`);
    },
    onError: (e) => setError(errorMessage(e)),
  });

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Return items"
      description="Choose the units you want to send back. Our team reviews every request."
      footer={
        <>
          <Button variant="outline" onClick={onClose}>Close</Button>
          <Button loading={submit.isPending} disabled={items.length === 0} onClick={() => { setError(''); submit.mutate(); }}>Request return</Button>
        </>
      }
    >
      <div className="space-y-4">
        {error && <FormAlert>{error}</FormAlert>}
        <ul className="divide-y divide-stone-100 rounded-xl border border-stone-200">
          {order.orderItems.map((i) => (
            <li key={i.id} className="flex items-center gap-3 p-3 text-sm">
              <span className="min-w-0 flex-1 truncate">{i.productName} <span className="text-stone-500">(bought {i.quantity})</span></span>
              <Input
                type="number" min={0} max={i.quantity} aria-label={`Units of ${i.productName} to return`} className="w-20"
                value={qty[i.id] ?? 0}
                onChange={(e) => setQty((q) => ({ ...q, [i.id]: Math.max(0, Math.min(i.quantity, Number(e.target.value) || 0)) }))}
              />
            </li>
          ))}
        </ul>
        <Field label="Reason">
          {(p) => (
            <Select {...p} value={reason} onChange={(e) => setReason(e.target.value as ReturnReason)}>
              {Object.entries(RETURN_REASON_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </Select>
          )}
        </Field>
        <Field label="What went wrong?" hint="Optional, but helps us decide faster.">
          {(p) => <Textarea {...p} rows={3} maxLength={1000} value={description} onChange={(e) => setDescription(e.target.value)} />}
        </Field>
      </div>
    </Modal>
  );
}
