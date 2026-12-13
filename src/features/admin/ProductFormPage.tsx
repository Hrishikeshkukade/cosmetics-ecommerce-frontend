import { useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Boxes, Plus, Trash2 } from 'lucide-react';
import { adminApi, catalogApi, inventoryApi } from '@/api/endpoints';
import type { PriceBreak, Product, ProductInput } from '@/api/types';
import { ApiError } from '@/lib/http';
import { useFormErrors } from '@/lib/forms';
import { useToast } from '@/lib/toast';
import { discountPercent, formatNumber, formatPrice } from '@/lib/format';
import { Button, ButtonLink } from '@/components/ui/Button';
import { Card, CardHeader, PageHeader } from '@/components/ui/Display';
import { Checkbox, Field, FormAlert, Input, Select, Textarea } from '@/components/ui/Form';
import { ProductImage } from '@/components/ui/Controls';
import { ErrorState, PageSpinner } from '@/components/ui/Feedback';
import { newSlabRow, toRows, validateSlabs, type SlabRow } from './priceSlabs';
import { emptyReceiveForm, toReceiveInput, validateReceive, type ReceiveForm } from './inventory';
import { ReceiveFields } from './StockDialogs';

const SKU_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._/-]{0,63}$/;

interface FormState {
  name: string;
  description: string;
  price: string;
  discountPrice: string;
  sku: string;
  lowStockThreshold: string;
  minOrderQuantity: string;
  schemeBuyQty: string;
  schemeFreeQty: string;
  imageUrl: string;
  categoryId: string;
  brandId: string;
  size: string;
  weight: string;
  ingredients: string;
  gstPercent: string;
  hsnCode: string;
  isFeatured: boolean;
}

const toForm = (p?: Product): FormState => ({
  name: p?.name ?? '',
  description: p?.description ?? '',
  price: p ? String(p.price) : '',
  discountPrice: p?.discountPrice ? String(p.discountPrice) : '',
  sku: p?.sku ?? '',
  lowStockThreshold: p?.lowStockThreshold != null ? String(p.lowStockThreshold) : '',
  minOrderQuantity: p ? String(p.minOrderQuantity ?? 1) : '1',
  schemeBuyQty: p?.schemeBuyQty ? String(p.schemeBuyQty) : '',
  schemeFreeQty: p?.schemeFreeQty ? String(p.schemeFreeQty) : '',
  imageUrl: p?.imageUrl ?? '',
  categoryId: p?.category ? String(p.category.id) : '',
  brandId: p?.brand ? String(p.brand.id) : '',
  size: p?.size ?? '',
  weight: p?.weight ?? '',
  ingredients: p?.ingredients ?? '',
  gstPercent: String(p?.gstPercent ?? 18),
  hsnCode: p?.hsnCode ?? '',
  isFeatured: p?.isFeatured ?? false,
});

function validate(f: FormState) {
  const e: Partial<Record<keyof FormState, string>> = {};
  const price = Number(f.price);
  const discount = f.discountPrice ? Number(f.discountPrice) : null;
  if (!f.name.trim()) e.name = 'Enter the product name';
  if (!(price > 0)) e.price = 'Enter a price above 0';
  if (discount !== null && !(discount > 0)) e.discountPrice = 'Enter a price above 0, or leave empty';
  else if (discount !== null && discount > price) e.discountPrice = 'Must not be more than the price';
  if (f.sku.trim() && !SKU_PATTERN.test(f.sku.trim())) e.sku = 'Use letters, digits and . _ / - only (no spaces, max 64)';
  if (f.lowStockThreshold) {
    const level = Number(f.lowStockThreshold);
    if (!Number.isInteger(level) || level < 0 || level > 100000) e.lowStockThreshold = 'Enter a whole number from 0 to 1,00,000, or leave empty';
  }
  const moq = Number(f.minOrderQuantity);
  if (!Number.isInteger(moq) || moq < 1 || moq > 10000) e.minOrderQuantity = 'Enter a whole number from 1 to 10,000';
  const hasBuy = f.schemeBuyQty.trim() !== '', hasFree = f.schemeFreeQty.trim() !== '';
  if (hasBuy !== hasFree) e.schemeBuyQty = 'Fill both scheme numbers, or leave both empty';
  else if (hasBuy && (!(Number(f.schemeBuyQty) >= 1) || !(Number(f.schemeFreeQty) >= 1))) e.schemeBuyQty = 'Use whole numbers of 1 or more';
  if (!f.categoryId) e.categoryId = 'Choose a category';
  if (!f.brandId) e.brandId = 'Choose a brand';
  if (f.imageUrl && !/^https?:\/\/\S+$/.test(f.imageUrl.trim())) e.imageUrl = 'Enter a full link starting with https://';
  return e;
}

class SlabSaveError extends Error {
  constructor(readonly saved: Product, override readonly cause: unknown) {
    super('Quantity prices not saved');
  }
}

/** The product was created but its opening stock was not received. */
class OpeningStockError extends Error {
  constructor(readonly saved: Product, override readonly cause: unknown) {
    super('Opening stock not received');
  }
}

function ProductForm({ product, breaks }: { product?: Product; breaks: PriceBreak[] }) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const toast = useToast();
  const [form, setForm] = useState(() => toForm(product));
  const { errors, setErrors, fromError, clear } = useFormErrors<FormState>();
  const categories = useQuery({ queryKey: ['admin', 'categories'], queryFn: catalogApi.allCategories });
  const brands = useQuery({ queryKey: ['admin', 'brands'], queryFn: catalogApi.allBrands });
  const [slabs, setSlabs] = useState<SlabRow[]>(() => toRows(breaks));
  const [slabError, setSlabError] = useState<string | null>(null);
  const [withStock, setWithStock] = useState(false);
  const [opening, setOpening] = useState<ReceiveForm>(emptyReceiveForm);
  const [openingErrors, setOpeningErrors] = useState<Partial<Record<keyof ReceiveForm, string>>>({});
  const slabsChanged =
    JSON.stringify(slabs.map((r) => [Number(r.minQuantity), Number(r.unitPrice)])) !==
    JSON.stringify(breaks.map((b) => [b.minQuantity, b.unitPrice]));

  const save = useMutation({
    mutationFn: async (body: ProductInput) => {
      const saved = await (product ? adminApi.updateProduct(product.id, body) : adminApi.createProduct(body));
      if (!product && withStock) {
        try {
          await inventoryApi.receive(saved.id, toReceiveInput(opening));
        } catch (error) {
          throw new OpeningStockError(saved, error);
        }
      }
      if (slabsChanged) {
        const payload = slabs
          .map((r) => ({ minQuantity: Number(r.minQuantity), unitPrice: Number(r.unitPrice) }))
          .sort((a, b) => a.minQuantity - b.minQuantity);
        try {
          await adminApi.savePriceBreaks(saved.id, payload);
        } catch (error) {
          // The product itself is saved; send the admin back to fix the slabs.
          throw new SlabSaveError(saved, error);
        }
      }
      return saved;
    },
    onSuccess: (saved) => {
      queryClient.invalidateQueries({ queryKey: ['products'] });
      queryClient.invalidateQueries({ queryKey: ['admin'] });
      queryClient.setQueryData(['product', saved.id], saved);
      toast.success(product ? 'Product updated' : 'Product added', saved.name);
      navigate('/admin/products');
    },
    onError: (error) => {
      if (error instanceof OpeningStockError) {
        queryClient.invalidateQueries({ queryKey: ['products'] });
        queryClient.invalidateQueries({ queryKey: ['admin'] });
        const why = error.cause instanceof ApiError ? error.cause.message : 'Receive the stock on this page.';
        toast.error('Product added, stock not received', slabsChanged ? `${why} Quantity prices were not saved either: add them on the edit page.` : why);
        navigate(`/admin/products/${error.saved.id}/stock`, { replace: true });
        return;
      }
      if (error instanceof SlabSaveError) {
        queryClient.invalidateQueries({ queryKey: ['admin'] });
        toast.success(product ? 'Product updated' : 'Product added', 'The quantity prices were not saved.');
        const msg = error.cause instanceof ApiError ? error.cause.message : 'Quantity prices not saved.';
        if (!product) navigate(`/admin/products/${error.saved.id}/edit`, { replace: true });
        else setSlabError(msg);
        return;
      }
      if (error instanceof ApiError && error.code === 'SKU_TAKEN') {
        setErrors({ sku: error.message, form: 'Please correct the highlighted fields.' });
      } else if (error instanceof ApiError && error.status === 409) {
        setErrors({ form: 'Someone else changed this product while you were editing. Reload the page to see their changes, then edit again.' });
      } else fromError(error, 'Product not saved.');
    },
  });

  const update = (field: keyof FormState) => (e: { target: { value: string } }) => {
    setForm((f) => ({ ...f, [field]: e.target.value }));
    clear(field);
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const problems = validate(form);
    const sellPrice = Number(form.discountPrice) || Number(form.price);
    const slabProblem = validateSlabs(slabs, sellPrice, Number(form.minOrderQuantity) || 1);
    setSlabError(slabProblem);
    const stockProblems = !product && withStock ? validateReceive(opening) : {};
    setOpeningErrors(stockProblems);
    if (Object.keys(problems).length || slabProblem || Object.keys(stockProblems).length)
      return setErrors({ ...problems, form: 'Please correct the highlighted fields.' });
    save.mutate({
      name: form.name.trim(),
      description: form.description.trim() || undefined,
      price: Number(form.price),
      discountPrice: form.discountPrice ? Number(form.discountPrice) : null,
      sku: form.sku.trim() || undefined,
      lowStockThreshold: form.lowStockThreshold ? Number(form.lowStockThreshold) : null,
      minOrderQuantity: Number(form.minOrderQuantity),
      schemeBuyQty: form.schemeBuyQty.trim() ? Number(form.schemeBuyQty) : null,
      schemeFreeQty: form.schemeFreeQty.trim() ? Number(form.schemeFreeQty) : null,
      imageUrl: form.imageUrl.trim() || undefined,
      categoryId: Number(form.categoryId),
      brandId: Number(form.brandId),
      size: form.size.trim() || undefined,
      weight: form.weight.trim() || undefined,
      ingredients: form.ingredients.trim() || undefined,
      gstPercent: Number(form.gstPercent),
      hsnCode: form.hsnCode.trim() || undefined,
      isFeatured: form.isFeatured,
      version: product?.version,
    });
  };

  const preview = { price: Number(form.price) || 0, discountPrice: Number(form.discountPrice) || null };
  const off = discountPercent(preview);

  return (
    <form onSubmit={submit} noValidate className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_320px]">
      <div className="space-y-6">
        {errors.form && <FormAlert>{errors.form}</FormAlert>}
        <Card>
          <CardHeader title="Basic details" />
          <div className="grid gap-4 p-5 sm:grid-cols-2">
            <Field label="Product name" required error={errors.name}>
              {(p) => <Input {...p} maxLength={200} value={form.name} onChange={update('name')} />}
            </Field>
            <Field label="SKU (product code)" error={errors.sku} hint={product ? 'Changing it breaks spreadsheets that use the old code' : 'Leave empty to number it automatically (SSD-000123)'}>
              {(p) => <Input {...p} maxLength={64} autoComplete="off" className="font-mono" value={form.sku} onChange={update('sku')} />}
            </Field>
            <Field label="Category" required error={errors.categoryId}>
              {(p) => (
                <Select {...p} value={form.categoryId} onChange={update('categoryId')}>
                  <option value="">Choose…</option>
                  {categories.data?.map((c) => <option key={c.id} value={c.id}>{c.name}{c.isActive ? '' : ' (inactive)'}</option>)}
                </Select>
              )}
            </Field>
            <Field label="Brand" required error={errors.brandId}>
              {(p) => (
                <Select {...p} value={form.brandId} onChange={update('brandId')}>
                  <option value="">Choose…</option>
                  {brands.data?.map((b) => <option key={b.id} value={b.id}>{b.name}{b.isActive ? '' : ' (inactive)'}</option>)}
                </Select>
              )}
            </Field>
            <Field label="Description" className="sm:col-span-2" error={errors.description}>
              {(p) => <Textarea {...p} rows={5} maxLength={2000} value={form.description} onChange={update('description')} />}
            </Field>
            <Field label="Size" hint="e.g. 1 L, 500 ml, Pack of 12">{(p) => <Input {...p} value={form.size} onChange={update('size')} />}</Field>
            <Field label="Weight" hint="e.g. 1.05 kg">{(p) => <Input {...p} value={form.weight} onChange={update('weight')} />}</Field>
            <Field label="Scheme: buy" hint="e.g. 12 (leave empty for no scheme)" error={errors.schemeBuyQty}>{(p) => <Input {...p} type="number" min={1} step={1} value={form.schemeBuyQty} onChange={update('schemeBuyQty')} />}</Field>
            <Field label="Scheme: get free" hint="e.g. 12 free for every 12 bought">{(p) => <Input {...p} type="number" min={1} step={1} value={form.schemeFreeQty} onChange={update('schemeFreeQty')} />}</Field>
            <Field label="GST %" hint="Prices include GST; the invoice splits it out. Usually 18." error={errors.gstPercent}>{(p) => <Input {...p} type="number" min={0} max={28} step="0.01" value={form.gstPercent} onChange={update('gstPercent')} />}</Field>
            <Field label="HSN code" hint="Printed on the invoice." error={errors.hsnCode}>{(p) => <Input {...p} maxLength={10} value={form.hsnCode} onChange={update('hsnCode')} />}</Field>
            <Field label="Ingredients" className="sm:col-span-2" error={errors.ingredients}>
              {(p) => <Textarea {...p} rows={3} maxLength={2000} value={form.ingredients} onChange={update('ingredients')} />}
            </Field>
          </div>
        </Card>

        <Card>
          <CardHeader title="Price & ordering" />
          <div className="grid gap-4 p-5 sm:grid-cols-2 lg:grid-cols-4">
            <Field label="Price (MRP) ₹" required error={errors.price}>
              {(p) => <Input {...p} type="number" min={0} step="0.01" inputMode="decimal" value={form.price} onChange={update('price')} />}
            </Field>
            <Field label="Selling price ₹" error={errors.discountPrice} hint={off > 0 ? `${off}% off the MRP` : 'Leave empty to sell at MRP'}>
              {(p) => <Input {...p} type="number" min={0} step="0.01" inputMode="decimal" value={form.discountPrice} onChange={update('discountPrice')} />}
            </Field>
            <Field label="Minimum order" required error={errors.minOrderQuantity} hint="Units per order">
              {(p) => <Input {...p} type="number" min={1} step={1} inputMode="numeric" value={form.minOrderQuantity} onChange={update('minOrderQuantity')} />}
            </Field>
            <Field label="Low-stock alert below" error={errors.lowStockThreshold} hint="Units. Empty = shop default">
              {(p) => <Input {...p} type="number" min={0} step={1} inputMode="numeric" value={form.lowStockThreshold} onChange={update('lowStockThreshold')} />}
            </Field>
          </div>
        </Card>

        {product ? (
          <Card className="flex flex-wrap items-center gap-4 p-5">
            <Boxes className="size-8 text-brand-700" />
            <div className="min-w-0 flex-1">
              <p className="font-semibold">{formatNumber(product.stockQuantity)} units in stock</p>
              <p className="text-sm text-stone-500">Stock is kept by batch and expiry date. Receive, adjust and see its history on the stock page.</p>
            </div>
            <ButtonLink to={`/admin/products/${product.id}/stock`} variant="outline">Manage stock</ButtonLink>
          </Card>
        ) : (
          <Card>
            <CardHeader title="Opening stock" description="Optional. You can also receive stock later from the product's stock page." />
            <div className="space-y-4 p-5">
              <Checkbox label="I have stock of this product now" checked={withStock} onChange={(e) => { setWithStock(e.target.checked); setOpeningErrors({}); }} />
              {withStock && (
                <ReceiveFields form={opening} errors={openingErrors} withNote={false}
                  onChange={(field, value) => { setOpening((f) => ({ ...f, [field]: value })); setOpeningErrors((e) => ({ ...e, [field]: undefined })); }} />
              )}
            </div>
          </Card>
        )}

        <Card>
          <CardHeader
            title="Quantity prices"
            description="Lower unit prices for bigger orders, e.g. 10+ units at ₹450. Tier and promotional discounts apply on top of the slab price."
          />
          <div className="space-y-3 p-5">
            {slabError && <FormAlert>{slabError}</FormAlert>}
            {slabs.length === 0 && <p className="text-sm text-stone-500">No quantity prices. Every quantity pays the selling price.</p>}
            {slabs.map((row, i) => (
              <div key={row.key} className="flex items-end gap-3">
                <Field label={`Slab ${i + 1}: from quantity`} className="flex-1">
                  {(p) => (
                    <Input {...p} type="number" min={2} step={1} inputMode="numeric" value={row.minQuantity}
                      onChange={(e) => { setSlabs((s) => s.map((r) => (r.key === row.key ? { ...r, minQuantity: e.target.value } : r))); setSlabError(null); }} />
                  )}
                </Field>
                <Field label="Unit price ₹" className="flex-1">
                  {(p) => (
                    <Input {...p} type="number" min={0} step="0.01" inputMode="decimal" value={row.unitPrice}
                      onChange={(e) => { setSlabs((s) => s.map((r) => (r.key === row.key ? { ...r, unitPrice: e.target.value } : r))); setSlabError(null); }} />
                  )}
                </Field>
                <Button variant="ghost" size="icon" aria-label={`Remove slab ${i + 1}`} onClick={() => setSlabs((s) => s.filter((r) => r.key !== row.key))}>
                  <Trash2 className="size-4" />
                </Button>
              </div>
            ))}
            {slabs.length < 10 && (
              <Button variant="outline" size="sm" icon={<Plus className="size-4" />}
                onClick={() => setSlabs((s) => [...s, newSlabRow()])}>
                Add quantity price
              </Button>
            )}
          </div>
        </Card>
      </div>

      <div className="space-y-6 xl:sticky xl:top-24 xl:self-start">
        <Card>
          <CardHeader title="Image" />
          <div className="space-y-4 p-5">
            <ProductImage src={form.imageUrl.trim() || null} alt={form.name || 'Product'} className="aspect-square w-full rounded-xl border border-stone-200" />
            <Field label="Image link" error={errors.imageUrl} hint="Paste a link to the product photo">
              {(p) => <Input {...p} type="url" placeholder="https://…" value={form.imageUrl} onChange={update('imageUrl')} />}
            </Field>
          </div>
        </Card>
        <Card className="space-y-4 p-5">
          <Checkbox label="Feature on the home page" checked={form.isFeatured} onChange={(e) => setForm((f) => ({ ...f, isFeatured: e.target.checked }))} />
          {preview.price > 0 && <p className="text-sm text-stone-600">Customers pay <strong>{formatPrice(preview.discountPrice && preview.discountPrice <= preview.price ? preview.discountPrice : preview.price)}</strong> per unit.</p>}
          <div className="flex gap-2">
            <Button type="submit" className="flex-1" loading={save.isPending}>{product ? 'Save changes' : 'Add product'}</Button>
            <Button variant="outline" onClick={() => navigate('/admin/products')}>Cancel</Button>
          </div>
        </Card>
      </div>
    </form>
  );
}

export default function ProductFormPage() {
  const { id } = useParams();
  const productId = id ? Number(id) : undefined;
  const product = useQuery({ queryKey: ['product', productId], queryFn: () => catalogApi.product(productId!), enabled: !!productId, staleTime: 0 });
  const breaks = useQuery({ queryKey: ['admin', 'breaks', productId], queryFn: () => adminApi.priceBreaks(productId!), enabled: !!productId, staleTime: 0 });

  return (
    <>
      <Link to="/admin/products" className="mb-4 inline-flex items-center gap-1 text-sm font-medium text-stone-600 hover:text-stone-900">
        <ArrowLeft className="size-4" /> Products
      </Link>
      <PageHeader title={productId ? 'Edit product' : 'Add product'} description={product.data ? product.data.name : undefined} />
      {productId && (product.isLoading || breaks.isLoading) ? (
        <PageSpinner />
      ) : productId && (product.error || !product.data || breaks.error) ? (
        <ErrorState error={product.error ?? breaks.error} onRetry={() => { product.refetch(); breaks.refetch(); }} />
      ) : (
        <ProductForm key={product.data?.id ?? 'new'} product={product.data} breaks={breaks.data ?? []} />
      )}
    </>
  );
}
