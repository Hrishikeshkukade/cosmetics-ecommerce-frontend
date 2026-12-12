import { useState, type FormEvent } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { inventoryApi } from '@/api/endpoints';
import type { AdjustmentReason, Batch } from '@/api/types';
import { useFormErrors } from '@/lib/forms';
import { useToast } from '@/lib/toast';
import { formatDay, formatNumber } from '@/lib/format';
import { cn } from '@/lib/cn';
import { Button } from '@/components/ui/Button';
import { Field, FormAlert, Input, Select, Textarea } from '@/components/ui/Form';
import { Modal } from '@/components/ui/Overlay';
import { emptyReceiveForm, reasonsFor, todayInIndia, toReceiveInput, validateReceive, type ReceiveForm } from './inventory';


/** The fields of a stock receipt. Used in the Receive dialog and for opening stock on a new product. */
export function ReceiveFields({ form, onChange, errors, withNote = true }: {
  form: ReceiveForm;
  onChange: (field: keyof ReceiveForm, value: string) => void;
  errors: Partial<Record<keyof ReceiveForm, string | undefined>>;
  withNote?: boolean;
}) {
  const bind = (field: keyof ReceiveForm) => ({ value: form[field], onChange: (e: { target: { value: string } }) => onChange(field, e.target.value) });
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <Field label="Batch / lot number" required error={errors.batchNumber} hint="As printed on the pack">
        {(p) => <Input {...p} maxLength={64} autoComplete="off" {...bind('batchNumber')} />}
      </Field>
      <Field label="Expiry date" error={errors.expiryDate} hint="Leave empty if it does not expire">
        {(p) => <Input {...p} type="date" min={todayInIndia()} {...bind('expiryDate')} />}
      </Field>
      <Field label="Quantity received" required error={errors.quantity}>
        {(p) => <Input {...p} type="number" min={1} step={1} inputMode="numeric" {...bind('quantity')} />}
      </Field>
      <Field label="Cost per unit ₹" error={errors.unitCost} hint="What you paid; used for stock value">
        {(p) => <Input {...p} type="number" min={0} step="0.01" inputMode="decimal" {...bind('unitCost')} />}
      </Field>
      <Field label="Supplier" error={errors.supplier} className={withNote ? undefined : 'sm:col-span-2'}>
        {(p) => <Input {...p} maxLength={200} {...bind('supplier')} />}
      </Field>
      {withNote && (
        <Field label="Note" error={errors.note} hint="e.g. invoice number">
          {(p) => <Input {...p} maxLength={500} {...bind('note')} />}
        </Field>
      )}
    </div>
  );
}

function useStockSaved(productId: number) {
  const queryClient = useQueryClient();
  return () => {
    queryClient.invalidateQueries({ queryKey: ['inventory'] });
    queryClient.invalidateQueries({ queryKey: ['products'] });
    queryClient.invalidateQueries({ queryKey: ['product', productId] });
    queryClient.invalidateQueries({ queryKey: ['admin'] });
  };
}

export function ReceiveStockModal({ productId, productName, open, onClose }: { productId: number; productName: string; open: boolean; onClose: () => void }) {
  const toast = useToast();
  const saved = useStockSaved(productId);
  const [form, setForm] = useState(emptyReceiveForm);
  const { errors, setErrors, fromError, clear } = useFormErrors<ReceiveForm>();

  const close = () => {
    setForm(emptyReceiveForm());
    setErrors({});
    onClose();
  };

  const receive = useMutation({
    mutationFn: () => inventoryApi.receive(productId, toReceiveInput(form)),
    onSuccess: (batch) => {
      saved();
      toast.success('Stock received', `${formatNumber(Number(form.quantity))} units into batch ${batch.batchNumber}.`);
      close();
    },
    onError: (e) => fromError(e, 'Stock not received.'),
  });

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const problems = validateReceive(form);
    if (Object.keys(problems).length) return setErrors({ ...problems, form: 'Please correct the highlighted fields.' });
    receive.mutate();
  };

  return (
    <Modal open={open} onClose={close} title="Receive stock" description={productName} size="lg">
      <form id="receive-stock" onSubmit={submit} noValidate className="space-y-4">
        {errors.form && <FormAlert>{errors.form}</FormAlert>}
        <ReceiveFields form={form} errors={errors} onChange={(field, value) => { setForm((f) => ({ ...f, [field]: value })); clear(field); }} />
        <p className="text-xs text-stone-500">Receiving a batch number this product already has adds to that batch. Its expiry date must then be the same.</p>
        <div className="flex justify-end gap-2 border-t border-stone-100 pt-4">
          <Button variant="outline" onClick={close}>Cancel</Button>
          <Button type="submit" loading={receive.isPending}>Receive stock</Button>
        </div>
      </form>
    </Modal>
  );
}

interface AdjustForm {
  direction: 'in' | 'out';
  quantity: string;
  reason: AdjustmentReason | '';
  note: string;
}

export function AdjustStockModal({ productId, batch, onClose }: { productId: number; batch: Batch | null; onClose: () => void }) {
  const toast = useToast();
  const saved = useStockSaved(productId);
  const expired = batch?.status === 'EXPIRED';
  const [form, setForm] = useState<AdjustForm>({ direction: 'out', quantity: '', reason: '', note: '' });
  const { errors, setErrors, fromError, clear } = useFormErrors<AdjustForm & { change: string }>();
  const set = <K extends keyof AdjustForm>(field: K, value: AdjustForm[K]) => {
    setForm((f) => ({ ...f, [field]: value, ...(field === 'direction' ? { reason: '' } : {}) }));
    clear(field);
  };

  const close = () => {
    setForm({ direction: 'out', quantity: '', reason: '', note: '' });
    setErrors({});
    onClose();
  };

  const adjust = useMutation({
    mutationFn: () =>
      inventoryApi.adjust(batch!.id, {
        change: (form.direction === 'out' ? -1 : 1) * Number(form.quantity),
        reason: form.reason as AdjustmentReason,
        note: form.note.trim() || undefined,
      }),
    onSuccess: (b) => {
      saved();
      toast.success('Stock adjusted', `Batch ${b.batchNumber} now has ${formatNumber(b.quantityRemaining)} units.`);
      close();
    },
    onError: (e) => fromError(e, 'Stock not adjusted.'),
  });

  if (!batch) return null;
  const qty = Number(form.quantity);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const problems: Partial<Record<keyof AdjustForm, string>> = {};
    if (!form.quantity || !Number.isInteger(qty) || qty < 1) problems.quantity = 'Enter a whole number, 1 or more';
    else if (form.direction === 'out' && qty > batch.quantityRemaining) problems.quantity = `This batch has only ${formatNumber(batch.quantityRemaining)} units`;
    if (!form.reason) problems.reason = 'Choose a reason';
    if (form.reason === 'OTHER' && !form.note.trim()) problems.note = 'Explain what happened';
    if (Object.keys(problems).length) return setErrors({ ...problems, form: 'Please correct the highlighted fields.' });
    adjust.mutate();
  };

  const after = batch.quantityRemaining + (form.direction === 'out' ? -1 : 1) * (Number.isInteger(qty) && qty > 0 ? qty : 0);

  return (
    <Modal open onClose={close} title={`Adjust batch ${batch.batchNumber}`} description={`${formatNumber(batch.quantityRemaining)} units now${batch.expiryDate ? ` · expires ${formatDay(batch.expiryDate)}` : ''}`}>
      <form onSubmit={submit} noValidate className="space-y-4">
        {(errors.form || errors.change) && <FormAlert>{errors.change ?? errors.form}</FormAlert>}
        <div role="radiogroup" aria-label="Direction" className="grid grid-cols-2 gap-2">
          {(['out', 'in'] as const).map((d) => (
            <button
              key={d}
              type="button"
              role="radio"
              aria-checked={form.direction === d}
              disabled={d === 'in' && expired}
              onClick={() => set('direction', d)}
              className={cn(
                'rounded-lg border px-3 py-2 text-sm font-semibold transition-colors disabled:opacity-40',
                form.direction === d ? 'border-brand-700 bg-brand-50 text-brand-900' : 'border-stone-300 text-stone-600 hover:bg-stone-50',
              )}
            >
              {d === 'out' ? 'Remove units' : 'Add units'}
            </button>
          ))}
        </div>
        {expired && <p className="text-xs text-stone-500">This batch has expired: units can only be removed.</p>}
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Units" required error={errors.quantity} hint={`Batch will have ${formatNumber(Math.max(after, 0))}`}>
            {(p) => <Input {...p} type="number" min={1} step={1} inputMode="numeric" value={form.quantity} onChange={(e) => set('quantity', e.target.value)} />}
          </Field>
          <Field label="Reason" required error={errors.reason}>
            {(p) => (
              <Select {...p} value={form.reason} onChange={(e) => set('reason', e.target.value as AdjustmentReason)}>
                <option value="">Choose…</option>
                {reasonsFor(form.direction).map((r) => <option key={r.value} value={r.value}>{r.label}</option>)}
              </Select>
            )}
          </Field>
        </div>
        <Field label="Note" required={form.reason === 'OTHER'} error={errors.note}>
          {(p) => <Textarea {...p} rows={2} maxLength={500} value={form.note} onChange={(e) => set('note', e.target.value)} />}
        </Field>
        <div className="flex justify-end gap-2 border-t border-stone-100 pt-4">
          <Button variant="outline" onClick={close}>Cancel</Button>
          <Button type="submit" loading={adjust.isPending}>Save adjustment</Button>
        </div>
      </form>
    </Modal>
  );
}
