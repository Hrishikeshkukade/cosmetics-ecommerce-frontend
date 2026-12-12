import { useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { BadgePercent, Pencil, Plus, Star, Trash2 } from 'lucide-react';
import { adminApi, catalogApi } from '@/api/endpoints';
import type { DiscountRule, DiscountRuleInput, DiscountScope, PriceTier, PriceTierInput } from '@/api/types';
import { formatDate } from '@/lib/format';
import { errorMessage } from '@/lib/http';
import { useFormErrors } from '@/lib/forms';
import { useToast } from '@/lib/toast';
import { Button } from '@/components/ui/Button';
import { Badge, Card, CardHeader, PageHeader, Table } from '@/components/ui/Display';
import { Checkbox, Field, FormAlert, Input, Select } from '@/components/ui/Form';
import { EmptyState, ErrorState, Skeleton } from '@/components/ui/Feedback';
import { Modal, useConfirm } from '@/components/ui/Overlay';

const TIERS_KEY = ['admin', 'tiers'] as const;
const RULES_KEY = ['admin', 'discounts'] as const;

const percentOk = (v: string, min: number) => {
  const n = Number(v);
  return v.trim() !== '' && Number.isFinite(n) && n >= min && n <= 90 && /^\d+(\.\d{1,2})?$/.test(v.trim());
};

// ---- Tiers -------------------------------------------------------------------

type TierForm = { code: string; name: string; discountPercent: string; isDefault: boolean };

function TierModal({ tier, onClose }: { tier: PriceTier | 'new'; onClose: () => void }) {
  const queryClient = useQueryClient();
  const toast = useToast();
  const editing = tier !== 'new' ? tier : null;
  const [form, setForm] = useState<TierForm>(editing
    ? { code: editing.code, name: editing.name, discountPercent: String(Number(editing.discountPercent)), isDefault: editing.isDefault }
    : { code: '', name: '', discountPercent: '0', isDefault: false });
  const { errors, setErrors, fromError, clear } = useFormErrors<TierForm>();
  const save = useMutation({
    mutationFn: (body: PriceTierInput) => (editing ? adminApi.updateTier(editing.id, body) : adminApi.createTier(body)),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: TIERS_KEY });
      toast.success(editing ? 'Tier saved' : 'Tier added');
      onClose();
    },
    onError: (e) => fromError(e, 'Tier not saved.'),
  });
  const set = (field: keyof TierForm, value: string | boolean) => {
    setForm((f) => ({ ...f, [field]: value }));
    clear(field);
  };
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const problems: Partial<Record<keyof TierForm, string>> = {};
    if (!/^[A-Za-z0-9_]{2,30}$/.test(form.code.trim())) problems.code = '2–30 letters, numbers or underscores';
    if (!form.name.trim()) problems.name = 'Enter a name';
    if (!percentOk(form.discountPercent, 0)) problems.discountPercent = 'Enter 0 to 90, up to 2 decimals';
    if (Object.keys(problems).length) return setErrors(problems);
    save.mutate({
      code: form.code.trim().toUpperCase(), name: form.name.trim(), discountPercent: Number(form.discountPercent),
      isDefault: form.isDefault || undefined, sortOrder: editing?.sortOrder,
    });
  };
  return (
    <Modal open onClose={onClose} title={editing ? `Edit ${editing.name}` : 'Add a price tier'}
      footer={<><Button variant="outline" onClick={onClose}>Cancel</Button><Button type="submit" form="tier-form" loading={save.isPending}>Save</Button></>}>
      <form id="tier-form" onSubmit={submit} noValidate className="space-y-4">
        {errors.form && <FormAlert>{errors.form}</FormAlert>}
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Name" required error={errors.name}>{(p) => <Input {...p} value={form.name} onChange={(e) => set('name', e.target.value)} />}</Field>
          <Field label="Code" required error={errors.code} hint="Short internal name, e.g. GOLD">
            {(p) => <Input {...p} value={form.code} className="uppercase" onChange={(e) => set('code', e.target.value)} />}
          </Field>
        </div>
        <Field label="Discount on the whole catalogue (%)" required error={errors.discountPercent}
          hint="Applied on top of quantity prices. If a brand or category discount is bigger, that one is used instead.">
          {(p) => <Input {...p} inputMode="decimal" value={form.discountPercent} onChange={(e) => set('discountPercent', e.target.value)} />}
        </Field>
        {!editing?.isDefault && (
          <Checkbox label="Make this the default tier for new businesses" checked={form.isDefault} onChange={(e) => set('isDefault', e.target.checked)} />
        )}
      </form>
    </Modal>
  );
}

function TiersCard() {
  const queryClient = useQueryClient();
  const toast = useToast();
  const confirm = useConfirm();
  const tiers = useQuery({ queryKey: TIERS_KEY, queryFn: adminApi.tiers });
  const [editing, setEditing] = useState<PriceTier | 'new' | null>(null);
  const remove = useMutation({
    mutationFn: (t: PriceTier) => adminApi.deleteTier(t.id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: TIERS_KEY });
      toast.success('Tier deleted');
    },
    onError: (e) => toast.error('Not deleted', errorMessage(e)),
  });

  return (
    <Card>
      <CardHeader
        title="Customer price tiers"
        description="Put each business in a tier from its page under Businesses. Only approved businesses get tier prices."
        action={<Button size="sm" variant="outline" icon={<Plus className="size-4" />} onClick={() => setEditing('new')}>Add tier</Button>}
      />
      {tiers.error ? (
        <div className="p-5"><ErrorState error={tiers.error} onRetry={() => tiers.refetch()} /></div>
      ) : !tiers.data ? (
        <div className="space-y-2 p-5">{Array.from({ length: 4 }, (_, i) => <Skeleton key={i} className="h-10" />)}</div>
      ) : (
        <Table>
          <thead><tr><th>Tier</th><th>Discount</th><th>Businesses</th><th /></tr></thead>
          <tbody>
            {tiers.data.map((t) => (
              <tr key={t.id}>
                <td>
                  <span className="font-medium">{t.name}</span> <span className="text-xs text-stone-500">{t.code}</span>
                  {t.isDefault && <Badge tone="brand" className="ml-2"><Star className="size-3" />Default</Badge>}
                </td>
                <td className="font-semibold">{Number(t.discountPercent)}%</td>
                <td>{t.businessCount}</td>
                <td>
                  <div className="flex justify-end gap-1">
                    <Button size="icon" variant="ghost" aria-label={`Edit ${t.name}`} onClick={() => setEditing(t)}><Pencil className="size-4" /></Button>
                    {!t.isDefault && (
                      <Button size="icon" variant="ghost" aria-label={`Delete ${t.name}`} onClick={async () => {
                        if (await confirm({ title: `Delete the ${t.name} tier?`, description: 'Only possible when no business is in it and no discount uses it.', confirmLabel: 'Delete', tone: 'danger' })) remove.mutate(t);
                      }}><Trash2 className="size-4" /></Button>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </Table>
      )}
      {editing && <TierModal tier={editing} onClose={() => setEditing(null)} />}
    </Card>
  );
}

// ---- Discount rules ------------------------------------------------------------

type RuleForm = {
  name: string; scope: DiscountScope; categoryId: string; brandId: string; priceTierId: string;
  discountPercent: string; startsAt: string; endsAt: string; isActive: boolean;
};

/** datetime-local value <-> server LocalDateTime (no time zone, as the server stores it). */
const toLocalInput = (v?: string | null) => (v ? v.slice(0, 16) : '');
const fromLocalInput = (v: string) => (v ? `${v}:00` : null);

function RuleModal({ rule, onClose }: { rule: DiscountRule | 'new'; onClose: () => void }) {
  const queryClient = useQueryClient();
  const toast = useToast();
  const editing = rule !== 'new' ? rule : null;
  const categories = useQuery({ queryKey: ['admin', 'categories-all'], queryFn: catalogApi.allCategories });
  const brands = useQuery({ queryKey: ['admin', 'brands-all'], queryFn: catalogApi.allBrands });
  const tiers = useQuery({ queryKey: TIERS_KEY, queryFn: adminApi.tiers });
  const [form, setForm] = useState<RuleForm>({
    name: editing?.name ?? '', scope: editing?.scope ?? 'CATEGORY',
    categoryId: editing?.categoryId ? String(editing.categoryId) : '', brandId: editing?.brandId ? String(editing.brandId) : '',
    priceTierId: editing?.priceTierId ? String(editing.priceTierId) : '',
    discountPercent: editing ? String(Number(editing.discountPercent)) : '',
    startsAt: toLocalInput(editing?.startsAt), endsAt: toLocalInput(editing?.endsAt), isActive: editing?.isActive ?? true,
  });
  const { errors, setErrors, fromError, clear } = useFormErrors<RuleForm>();
  const save = useMutation({
    mutationFn: (body: DiscountRuleInput) => (editing ? adminApi.updateDiscount(editing.id, body) : adminApi.createDiscount(body)),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: RULES_KEY });
      toast.success(editing ? 'Discount saved' : 'Discount added');
      onClose();
    },
    onError: (e) => fromError(e, 'Discount not saved.'),
  });
  const set = (field: keyof RuleForm, value: string | boolean) => {
    setForm((f) => ({ ...f, [field]: value }));
    clear(field);
  };
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const problems: Partial<Record<keyof RuleForm, string>> = {};
    if (!form.name.trim()) problems.name = 'Give the discount a name customers will see, e.g. "Hair care week"';
    if (form.scope === 'CATEGORY' && !form.categoryId) problems.categoryId = 'Choose a category';
    if (form.scope === 'BRAND' && !form.brandId) problems.brandId = 'Choose a brand';
    if (!percentOk(form.discountPercent, 0.01)) problems.discountPercent = 'Enter more than 0 and at most 90';
    if (form.startsAt && form.endsAt && form.startsAt >= form.endsAt) problems.endsAt = 'Must be after the start';
    if (Object.keys(problems).length) return setErrors(problems);
    save.mutate({
      name: form.name.trim(), scope: form.scope,
      categoryId: form.scope === 'CATEGORY' ? Number(form.categoryId) : null,
      brandId: form.scope === 'BRAND' ? Number(form.brandId) : null,
      priceTierId: form.priceTierId ? Number(form.priceTierId) : null,
      discountPercent: Number(form.discountPercent),
      startsAt: fromLocalInput(form.startsAt), endsAt: fromLocalInput(form.endsAt), isActive: form.isActive,
    });
  };

  return (
    <Modal open size="lg" onClose={onClose} title={editing ? 'Edit discount' : 'Add a discount'}
      description="Customers get the single biggest discount they qualify for; discounts are never added together."
      footer={<><Button variant="outline" onClick={onClose}>Cancel</Button><Button type="submit" form="rule-form" loading={save.isPending}>Save</Button></>}>
      <form id="rule-form" onSubmit={submit} noValidate className="space-y-4">
        {errors.form && <FormAlert>{errors.form}</FormAlert>}
        <Field label="Name" required error={errors.name} hint="Shown to customers next to the price.">
          {(p) => <Input {...p} maxLength={120} value={form.name} onChange={(e) => set('name', e.target.value)} />}
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Applies to" required>
            {(p) => (
              <Select {...p} value={form.scope} onChange={(e) => set('scope', e.target.value)}>
                <option value="CATEGORY">One category</option>
                <option value="BRAND">One brand</option>
                <option value="ALL">The whole catalogue</option>
              </Select>
            )}
          </Field>
          {form.scope === 'CATEGORY' && (
            <Field label="Category" required error={errors.categoryId}>
              {(p) => (
                <Select {...p} value={form.categoryId} onChange={(e) => set('categoryId', e.target.value)}>
                  <option value="">Choose…</option>
                  {categories.data?.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </Select>
              )}
            </Field>
          )}
          {form.scope === 'BRAND' && (
            <Field label="Brand" required error={errors.brandId}>
              {(p) => (
                <Select {...p} value={form.brandId} onChange={(e) => set('brandId', e.target.value)}>
                  <option value="">Choose…</option>
                  {brands.data?.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
                </Select>
              )}
            </Field>
          )}
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Discount (%)" required error={errors.discountPercent}>
            {(p) => <Input {...p} inputMode="decimal" value={form.discountPercent} onChange={(e) => set('discountPercent', e.target.value)} />}
          </Field>
          <Field label="Who gets it" hint="Everyone includes visitors who are not signed in.">
            {(p) => (
              <Select {...p} value={form.priceTierId} onChange={(e) => set('priceTierId', e.target.value)}>
                <option value="">Everyone</option>
                {tiers.data?.map((t) => <option key={t.id} value={t.id}>Only {t.name} tier</option>)}
              </Select>
            )}
          </Field>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Starts" hint="Leave empty to start now.">
            {(p) => <Input {...p} type="datetime-local" value={form.startsAt} onChange={(e) => set('startsAt', e.target.value)} />}
          </Field>
          <Field label="Ends" error={errors.endsAt} hint="Leave empty for no end date.">
            {(p) => <Input {...p} type="datetime-local" value={form.endsAt} onChange={(e) => set('endsAt', e.target.value)} />}
          </Field>
        </div>
        <Checkbox label="Switched on" checked={form.isActive} onChange={(e) => set('isActive', e.target.checked)} />
      </form>
    </Modal>
  );
}

function ruleTarget(r: DiscountRule) {
  if (r.scope === 'ALL') return 'Whole catalogue';
  return r.scope === 'CATEGORY' ? `Category: ${r.categoryName ?? '—'}` : `Brand: ${r.brandName ?? '—'}`;
}

function ruleWhen(r: DiscountRule) {
  if (!r.startsAt && !r.endsAt) return 'Always';
  if (r.startsAt && r.endsAt) return `${formatDate(r.startsAt)} – ${formatDate(r.endsAt)}`;
  return r.startsAt ? `From ${formatDate(r.startsAt)}` : `Until ${formatDate(r.endsAt)}`;
}

function RulesCard() {
  const queryClient = useQueryClient();
  const toast = useToast();
  const confirm = useConfirm();
  const rules = useQuery({ queryKey: RULES_KEY, queryFn: adminApi.discounts });
  const [editing, setEditing] = useState<DiscountRule | 'new' | null>(null);
  const remove = useMutation({
    mutationFn: (r: DiscountRule) => adminApi.deleteDiscount(r.id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: RULES_KEY });
      toast.success('Discount deleted');
    },
    onError: (e) => toast.error('Not deleted', errorMessage(e)),
  });

  return (
    <Card>
      <CardHeader
        title="Brand, category and promotion discounts"
        description="For example 5% off one brand for Gold businesses, or a festive offer for everyone with an end date."
        action={<Button size="sm" icon={<Plus className="size-4" />} onClick={() => setEditing('new')}>Add discount</Button>}
      />
      {rules.error ? (
        <div className="p-5"><ErrorState error={rules.error} onRetry={() => rules.refetch()} /></div>
      ) : !rules.data ? (
        <div className="space-y-2 p-5">{Array.from({ length: 3 }, (_, i) => <Skeleton key={i} className="h-10" />)}</div>
      ) : !rules.data.length ? (
        <div className="p-5"><EmptyState icon={<BadgePercent className="size-6" />} title="No discounts yet" description="Tier discounts above still apply." /></div>
      ) : (
        <Table>
          <thead><tr><th>Discount</th><th>Applies to</th><th>Who</th><th>When</th><th>Status</th><th /></tr></thead>
          <tbody>
            {rules.data.map((r) => (
              <tr key={r.id}>
                <td><span className="font-medium">{r.name}</span> <span className="font-semibold text-emerald-700">{Number(r.discountPercent)}% off</span></td>
                <td>{ruleTarget(r)}</td>
                <td>{r.priceTierName ? `${r.priceTierName} tier` : 'Everyone'}</td>
                <td className="text-stone-600">{ruleWhen(r)}</td>
                <td>{r.live ? <Badge tone="success">Live</Badge> : <Badge>{r.isActive ? 'Scheduled / ended' : 'Off'}</Badge>}</td>
                <td>
                  <div className="flex justify-end gap-1">
                    <Button size="icon" variant="ghost" aria-label={`Edit ${r.name}`} onClick={() => setEditing(r)}><Pencil className="size-4" /></Button>
                    <Button size="icon" variant="ghost" aria-label={`Delete ${r.name}`} onClick={async () => {
                      if (await confirm({ title: `Delete "${r.name}"?`, confirmLabel: 'Delete', tone: 'danger' })) remove.mutate(r);
                    }}><Trash2 className="size-4" /></Button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </Table>
      )}
      {editing && <RuleModal rule={editing} onClose={() => setEditing(null)} />}
    </Card>
  );
}

export default function PricingPage() {
  return (
    <>
      <PageHeader
        title="Pricing & discounts"
        description="How prices are worked out: the product's price, then its quantity price (set on each product), then the biggest discount the customer qualifies for."
      />
      <div className="space-y-6">
        <TiersCard />
        <RulesCard />
      </div>
    </>
  );
}
