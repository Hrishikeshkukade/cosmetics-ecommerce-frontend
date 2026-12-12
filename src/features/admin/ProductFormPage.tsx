import { useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Plus, Trash2 } from 'lucide-react';
import { adminApi, catalogApi } from '@/api/endpoints';
import type { PriceBreak, Product, ProductInput } from '@/api/types';
import { ApiError } from '@/lib/http';
import { useFormErrors } from '@/lib/forms';
import { useToast } from '@/lib/toast';
import { discountPercent, formatPrice } from '@/lib/format';
import { Button } from '@/components/ui/Button';
import { Card, CardHeader, PageHeader } from '@/components/ui/Display';
import { Checkbox, Field, FormAlert, Input, Select, Textarea } from '@/components/ui/Form';
import { ProductImage } from '@/components/ui/Controls';
import { ErrorState, PageSpinner } from '@/components/ui/Feedback';
import { newSlabRow, toRows, validateSlabs, type SlabRow } from './priceSlabs';

interface FormState {
  name: string;
  description: string;
  price: string;
  discountPrice: string;
  stockQuantity: string;
  minOrderQuantity: string;
  imageUrl: string;
  categoryId: string;
  brandId: string;
  size: string;
  weight: string;
  ingredients: string;
  isFeatured: boolean;
}

const toForm = (p?: Product): FormState => ({
  name: p?.name ?? '',
  description: p?.description ?? '',
  price: p ? String(p.price) : '',
  discountPrice: p?.discountPrice ? String(p.discountPrice) : '',
  stockQuantity: p ? String(p.stockQuantity) : '',
  minOrderQuantity: p ? String(p.minOrderQuantity ?? 1) : '1',
  imageUrl: p?.imageUrl ?? '',
  categoryId: p?.category ? String(p.category.id) : '',
  brandId: p?.brand ? String(p.brand.id) : '',
  size: p?.size ?? '',
  weight: p?.weight ?? '',
  ingredients: p?.ingredients ?? '',
  isFeatured: p?.isFeatured ?? false,
});

function validate(f: FormState) {
  const e: Partial<Record<keyof FormState, string>> = {};
  const price = Number(f.price);
  const discount = f.discountPrice ? Number(f.discountPrice) : null;
  const stock = Number(f.stockQuantity);
  if (!f.name.trim()) e.name = 'Enter the product name';
  if (!(price > 0)) e.price = 'Enter a price above 0';
  if (discount !== null && !(discount > 0)) e.discountPrice = 'Enter a price above 0, or leave empty';
  else if (discount !== null && discount > price) e.discountPrice = 'Must not be more than the price';
  if (!Number.isInteger(stock) || stock < 0) e.stockQuantity = 'Enter a whole number, 0 or more';
  const moq = Number(f.minOrderQuantity);
  if (!Number.isInteger(moq) || moq < 1 || moq > 10000) e.minOrderQuantity = 'Enter a whole number from 1 to 10,000';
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
  const slabsChanged =
    JSON.stringify(slabs.map((r) => [Number(r.minQuantity), Number(r.unitPrice)])) !==
    JSON.stringify(breaks.map((b) => [b.minQuantity, b.unitPrice]));

  const save = useMutation({
    mutationFn: async (body: ProductInput) => {
      const saved = await (product ? adminApi.updateProduct(product.id, body) : adminApi.createProduct(body));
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
      if (error instanceof SlabSaveError) {
        queryClient.invalidateQueries({ queryKey: ['admin'] });
        toast.success(product ? 'Product updated' : 'Product added', 'The quantity prices were not saved.');
        const msg = error.cause instanceof ApiError ? error.cause.message : 'Quantity prices not saved.';
        if (!product) navigate(`/admin/products/${error.saved.id}/edit`, { replace: true });
        else setSlabError(msg);
        return;
      }
      if (error instanceof ApiError && error.status === 409) {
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
    if (Object.keys(problems).length || slabProblem)
      return setErrors({ ...problems, form: 'Please correct the highlighted fields.' });
    save.mutate({
      name: form.name.trim(),
      description: form.description.trim() || undefined,
      price: Number(form.price),
      discountPrice: form.discountPrice ? Number(form.discountPrice) : null,
      stockQuantity: Number(form.stockQuantity),
      minOrderQuantity: Number(form.minOrderQuantity),
      imageUrl: form.imageUrl.trim() || undefined,
      categoryId: Number(form.categoryId),
      brandId: Number(form.brandId),
      size: form.size.trim() || undefined,
      weight: form.weight.trim() || undefined,
      ingredients: form.ingredients.trim() || undefined,
      isFeatured: form.isFeatured,
      version: product?.version,
    });
  };

  const preview = { price: Number(form.price) || 0, discountPrice: Number(form.discountPrice) || null };
  const off = discountPercent(preview);

  return (
    <form onSubmit={submit} noValidate className="grid gap-6 xl:grid-cols-[1fr_320px]">
      <div className="space-y-6">
        {errors.form && <FormAlert>{errors.form}</FormAlert>}
        <Card>
          <CardHeader title="Basic details" />
          <div className="grid gap-4 p-5 sm:grid-cols-2">
            <Field label="Product name" required error={errors.name} className="sm:col-span-2">
              {(p) => <Input {...p} maxLength={200} value={form.name} onChange={update('name')} />}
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
            <Field label="Ingredients" className="sm:col-span-2" error={errors.ingredients}>
              {(p) => <Textarea {...p} rows={3} maxLength={2000} value={form.ingredients} onChange={update('ingredients')} />}
            </Field>
          </div>
        </Card>

        <Card>
          <CardHeader title="Price & stock" />
          <div className="grid gap-4 p-5 sm:grid-cols-2 lg:grid-cols-4">
            <Field label="Price (MRP) ₹" required error={errors.price}>
              {(p) => <Input {...p} type="number" min={0} step="0.01" inputMode="decimal" value={form.price} onChange={update('price')} />}
            </Field>
            <Field label="Selling price ₹" error={errors.discountPrice} hint={off > 0 ? `${off}% off the MRP` : 'Leave empty to sell at MRP'}>
              {(p) => <Input {...p} type="number" min={0} step="0.01" inputMode="decimal" value={form.discountPrice} onChange={update('discountPrice')} />}
            </Field>
            <Field label="Units in stock" required error={errors.stockQuantity}>
              {(p) => <Input {...p} type="number" min={0} step={1} inputMode="numeric" value={form.stockQuantity} onChange={update('stockQuantity')} />}
            </Field>
            <Field label="Minimum order" required error={errors.minOrderQuantity} hint="Units per order">
              {(p) => <Input {...p} type="number" min={1} step={1} inputMode="numeric" value={form.minOrderQuantity} onChange={update('minOrderQuantity')} />}
            </Field>
          </div>
        </Card>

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
