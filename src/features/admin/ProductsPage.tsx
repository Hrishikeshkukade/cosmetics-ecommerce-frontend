import { useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Boxes, Pencil, Plus, Search, Star, Trash2, Upload } from 'lucide-react';
import { adminApi, catalogApi } from '@/api/endpoints';
import { useBrands, useCategories } from '@/api/queries';
import type { Product } from '@/api/types';
import { errorMessage } from '@/lib/http';
import { useToast } from '@/lib/toast';
import { useDebounced } from '@/lib/useDebounced';
import { formatNumber, formatPrice, effectivePrice } from '@/lib/format';
import { ButtonLink } from '@/components/ui/Button';
import { Card, PageHeader, Table } from '@/components/ui/Display';
import { Select } from '@/components/ui/Form';
import { Pagination, ProductImage } from '@/components/ui/Controls';
import { EmptyState, ErrorState, Skeleton } from '@/components/ui/Feedback';
import { useConfirm } from '@/components/ui/Overlay';

function LowStockTable() {
  const low = useQuery({ queryKey: ['admin', 'low-stock'], queryFn: adminApi.lowStock });
  if (low.error) return <div className="p-5"><ErrorState error={low.error} onRetry={() => low.refetch()} /></div>;
  if (low.isLoading) return <div className="p-5"><Skeleton className="h-40" /></div>;
  if (!low.data?.length) return <div className="p-5"><EmptyState title="Nothing is running low" description="Every product is at or above its low-stock alert level." /></div>;
  return <ProductRows products={low.data} />;
}

function ProductRows({ products, dim }: { products: Product[]; dim?: boolean }) {
  const queryClient = useQueryClient();
  const confirm = useConfirm();
  const toast = useToast();
  const remove = useMutation({
    mutationFn: (p: Product) => adminApi.deleteProduct(p.id),
    onSuccess: (_, p) => {
      queryClient.invalidateQueries({ queryKey: ['products'] });
      queryClient.invalidateQueries({ queryKey: ['admin'] });
      toast.success('Product removed', `${p.name} is no longer in the catalogue.`);
    },
    onError: (e) => toast.error('Could not remove product', errorMessage(e)),
  });

  return (
    <Table className={dim ? 'opacity-60' : undefined}>
      <thead>
        <tr><th>Product</th><th>Category</th><th className="text-right">Price</th><th className="text-right">Stock</th><th className="text-right">Sold</th><th /></tr>
      </thead>
      <tbody>
        {products.map((p) => (
          <tr key={p.id}>
            <td>
              <div className="flex items-center gap-3">
                <ProductImage src={p.imageUrl} alt={p.name} className="size-11 shrink-0 rounded-lg border border-stone-200" />
                <div className="min-w-0">
                  <Link to={`/admin/products/${p.id}/edit`} className="flex items-center gap-1.5 font-medium text-stone-900 hover:text-brand-800">
                    <span className="max-w-xs truncate">{p.name}</span>
                    {p.isFeatured && <Star className="size-3.5 shrink-0 fill-accent-400 text-accent-400" aria-label="Featured" />}
                  </Link>
                  <p className="text-xs text-stone-500"><span className="font-mono">{p.sku}</span> · {p.brand?.name ?? '—'}</p>
                </div>
              </div>
            </td>
            <td className="text-stone-600">{p.category?.name ?? '—'}</td>
            <td className="text-right">
              <p className="font-semibold">{formatPrice(effectivePrice(p))}</p>
              {effectivePrice(p) < p.price && <p className="text-xs text-stone-500 line-through">{formatPrice(p.price)}</p>}
            </td>
            <td className="text-right">
              <Link to={`/admin/products/${p.id}/stock`} className={p.stockQuantity === 0 ? 'font-bold text-red-600 hover:underline' : 'font-medium hover:text-brand-800 hover:underline'} title="Batches and stock history">
                {p.stockQuantity === 0 ? 'Out of stock' : formatNumber(p.stockQuantity)}
              </Link>
            </td>
            <td className="text-right text-stone-600">{formatNumber(p.soldCount)}</td>
            <td>
              <div className="flex justify-end gap-1">
                <Link to={`/admin/products/${p.id}/stock`} className="rounded-lg p-2 text-stone-500 hover:bg-stone-100 hover:text-stone-900" aria-label={`Stock of ${p.name}`} title="Stock"><Boxes className="size-4" /></Link>
                <Link to={`/admin/products/${p.id}/edit`} className="rounded-lg p-2 text-stone-500 hover:bg-stone-100 hover:text-stone-900" aria-label={`Edit ${p.name}`} title="Edit"><Pencil className="size-4" /></Link>
                <button
                  type="button"
                  className="rounded-lg p-2 text-stone-500 hover:bg-red-50 hover:text-red-600"
                  aria-label={`Remove ${p.name}`}
                  onClick={async () => {
                    if (await confirm({ title: `Remove ${p.name}?`, description: 'The product is hidden from the catalogue. Past orders keep their details.', confirmLabel: 'Remove product' })) remove.mutate(p);
                  }}
                >
                  <Trash2 className="size-4" />
                </button>
              </div>
            </td>
          </tr>
        ))}
      </tbody>
    </Table>
  );
}

export default function ProductsPage() {
  const [params, setParams] = useSearchParams();
  const [keyword, setKeyword] = useState(params.get('q') ?? '');
  const debounced = useDebounced(keyword.trim());
  const categoryId = Number(params.get('category')) || undefined;
  const brandId = Number(params.get('brand')) || undefined;
  const lowOnly = params.get('stock') === 'low';
  const page = Math.max(0, Number(params.get('page') ?? 1) - 1) || 0;
  const { data: categories = [] } = useCategories();
  const { data: brands = [] } = useBrands();

  const search = { keyword: debounced || undefined, categoryId, brandId, page, size: 25, sortBy: 'createdAt' as const, sortOrder: 'desc' as const };
  const products = useQuery({ queryKey: ['products', 'admin', search], queryFn: () => catalogApi.search(search), placeholderData: keepPreviousData, enabled: !lowOnly });

  const set = (changes: Record<string, string | undefined>) => {
    const next = new URLSearchParams(params);
    Object.entries(changes).forEach(([k, v]) => (v ? next.set(k, v) : next.delete(k)));
    if (!('page' in changes)) next.delete('page');
    setParams(next, { replace: true });
  };

  return (
    <>
      <PageHeader
        title="Products"
        description={products.data && !lowOnly ? `${formatNumber(products.data.totalElements)} products in the catalogue` : 'Manage your catalogue'}
        actions={
          <>
            <ButtonLink to="/admin/imports" variant="outline" icon={<Upload className="size-4" />}>Import products</ButtonLink>
            <ButtonLink to="/admin/products/new" icon={<Plus className="size-4" />}>Add product</ButtonLink>
          </>
        }
      />
      <Card>
        <div className="flex flex-wrap items-center gap-3 border-b border-stone-100 p-4">
          <div className="relative min-w-56 flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-stone-500" />
            <input
              type="search"
              value={keyword}
              onChange={(e) => {
                setKeyword(e.target.value);
                set({ q: e.target.value.trim() || undefined });
              }}
              placeholder="Search by name, SKU or description"
              aria-label="Search products"
              disabled={lowOnly}
              className="h-10 w-full rounded-lg border border-stone-300 pl-9 pr-3 text-sm focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/20 disabled:bg-stone-100"
            />
          </div>
          <Select className="w-44" value={categoryId ?? ''} onChange={(e) => set({ category: e.target.value || undefined })} aria-label="Filter by category" disabled={lowOnly}>
            <option value="">All categories</option>
            {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </Select>
          <Select className="w-44" value={brandId ?? ''} onChange={(e) => set({ brand: e.target.value || undefined })} aria-label="Filter by brand" disabled={lowOnly}>
            <option value="">All brands</option>
            {brands.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
          </Select>
          <Select className="w-40" value={lowOnly ? 'low' : ''} onChange={(e) => set({ stock: e.target.value || undefined })} aria-label="Filter by stock">
            <option value="">Any stock</option>
            <option value="low">Below alert level</option>
          </Select>
        </div>

        {lowOnly ? (
          <LowStockTable />
        ) : products.error ? (
          <div className="p-5"><ErrorState error={products.error} onRetry={() => products.refetch()} /></div>
        ) : products.isLoading ? (
          <div className="space-y-2 p-5">{Array.from({ length: 8 }, (_, i) => <Skeleton key={i} className="h-14" />)}</div>
        ) : !products.data?.content.length ? (
          <div className="p-5">
            <EmptyState title={debounced || categoryId || brandId ? 'No products match' : 'No products yet'} description={debounced || categoryId || brandId ? 'Try a different search or filter.' : 'Add your first product or upload an Excel sheet.'} action={<ButtonLink to="/admin/products/new">Add product</ButtonLink>} />
          </div>
        ) : (
          <ProductRows products={products.data.content} dim={products.isPlaceholderData} />
        )}

        {!lowOnly && products.data && products.data.totalPages > 1 && (
          <div className="border-t border-stone-100 p-4">
            <Pagination page={products.data.number} totalPages={products.data.totalPages} onChange={(p) => set({ page: p > 0 ? String(p + 1) : undefined })} />
          </div>
        )}
      </Card>
    </>
  );
}
