import { useState } from 'react';
import { useSearchParams } from 'react-router';
import { SlidersHorizontal, X, SearchX } from 'lucide-react';
import { useBrands, useCategories, useProductSearch } from '@/api/queries';
import type { Brand, Category } from '@/api/types';
import { cn } from '@/lib/cn';
import { formatNumber } from '@/lib/format';
import { Button } from '@/components/ui/Button';
import { Checkbox, Input, Select } from '@/components/ui/Form';
import { Drawer } from '@/components/ui/Overlay';
import { Pagination } from '@/components/ui/Controls';
import { EmptyState, ErrorState } from '@/components/ui/Feedback';
import { ProductGrid } from '@/components/product/ProductCard';
import { SORTS, searchFromParams, type SortKey } from './catalogParams';

type Setter = (changes: Record<string, string | null>) => void;

function FilterPanel({ params, set, categories, brands }: { params: URLSearchParams; set: Setter; categories: Category[]; brands: Brand[] }) {
  const [min, setMin] = useState(params.get('min') ?? '');
  const [max, setMax] = useState(params.get('max') ?? '');
  const category = params.get('category');
  const brand = params.get('brand');
  const radio = (active: boolean) =>
    cn('flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-sm transition-colors', active ? 'bg-brand-50 font-semibold text-brand-800' : 'text-stone-700 hover:bg-stone-100');

  return (
    <div className="space-y-7">
      <section>
        <h3 className="mb-2 px-3 text-xs font-semibold uppercase tracking-wide text-stone-500">Category</h3>
        <button type="button" className={radio(!category)} onClick={() => set({ category: null })}>All categories</button>
        {categories.map((c) => (
          <button key={c.id} type="button" className={radio(category === String(c.id))} onClick={() => set({ category: String(c.id) })} aria-pressed={category === String(c.id)}>
            {c.name}
          </button>
        ))}
      </section>

      {brands.length > 0 && (
        <section>
          <h3 className="mb-2 px-3 text-xs font-semibold uppercase tracking-wide text-stone-500">Brand</h3>
          <Select value={brand ?? ''} onChange={(e) => set({ brand: e.target.value || null })} aria-label="Brand">
            <option value="">All brands</option>
            {brands.map((b) => (
              <option key={b.id} value={b.id}>{b.name}</option>
            ))}
          </Select>
        </section>
      )}

      <section>
        <h3 className="mb-2 px-3 text-xs font-semibold uppercase tracking-wide text-stone-500">Price (₹)</h3>
        <form
          className="flex items-center gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            set({ min: min || null, max: max || null });
          }}
        >
          <Input type="number" min={0} inputMode="numeric" placeholder="Min" value={min} onChange={(e) => setMin(e.target.value)} aria-label="Minimum price" />
          <span className="text-stone-400">–</span>
          <Input type="number" min={0} inputMode="numeric" placeholder="Max" value={max} onChange={(e) => setMax(e.target.value)} aria-label="Maximum price" />
          <Button type="submit" variant="outline" size="md" className="shrink-0 px-3">Go</Button>
        </form>
      </section>

      <section className="px-3">
        <Checkbox label="In stock only" checked={params.get('stock') === '1'} onChange={(e) => set({ stock: e.target.checked ? '1' : null })} />
      </section>
    </div>
  );
}

export default function CataloguePage() {
  const [params, setParams] = useSearchParams();
  const [filtersOpen, setFiltersOpen] = useState(false);
  const { sortKey, ...search } = searchFromParams(params);
  const results = useProductSearch(search);
  const { data: categories = [] } = useCategories();
  const { data: brands = [] } = useBrands();

  const set: Setter = (changes) => {
    const next = new URLSearchParams(params);
    for (const [k, v] of Object.entries(changes)) {
      if (v === null || v === '') next.delete(k);
      else next.set(k, v);
    }
    if (!('page' in changes)) next.delete('page'); // any filter change goes back to page 1
    setParams(next);
  };

  const categoryName = categories.find((c) => c.id === search.categoryId)?.name;
  const brandName = brands.find((b) => b.id === search.brandId)?.name;
  type Chip = { key: string; label: string; clear: Record<string, null> };
  const chips = ([
    search.keyword ? { key: 'q', label: `“${search.keyword}”`, clear: { q: null } } : null,
    categoryName ? { key: 'category', label: categoryName, clear: { category: null } } : null,
    brandName ? { key: 'brand', label: brandName, clear: { brand: null } } : null,
    search.minPrice !== undefined || search.maxPrice !== undefined
      ? { key: 'price', label: `₹${search.minPrice ?? 0} – ${search.maxPrice !== undefined ? `₹${search.maxPrice}` : 'any'}`, clear: { min: null, max: null } }
      : null,
    search.inStockOnly ? { key: 'stock', label: 'In stock', clear: { stock: null } } : null,
  ] as (Chip | null)[]).filter((c): c is Chip => c !== null);

  const title = search.keyword ? `Results for “${search.keyword}”` : categoryName ?? brandName ?? 'All products';
  const total = results.data?.totalElements;
  const panel = <FilterPanel key={params.toString()} params={params} set={set} categories={categories} brands={brands} />;

  return (
    <div className="container-page py-8">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold sm:text-3xl">{title}</h1>
          <p className="mt-1 text-sm text-stone-500" aria-live="polite">
            {total === undefined ? 'Loading products…' : `${formatNumber(total)} product${total === 1 ? '' : 's'}`}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" className="lg:hidden" icon={<SlidersHorizontal className="size-4" />} onClick={() => setFiltersOpen(true)}>
            Filters{chips.length ? ` (${chips.length})` : ''}
          </Button>
          <Select value={sortKey} onChange={(e) => set({ sort: e.target.value === 'newest' ? null : (e.target.value as SortKey) })} aria-label="Sort products" className="w-48">
            {Object.entries(SORTS).map(([key, s]) => (
              <option key={key} value={key}>{s.label}</option>
            ))}
          </Select>
        </div>
      </div>

      <div className="grid gap-8 lg:grid-cols-[240px_1fr]">
        <aside className="hidden lg:block" aria-label="Filters">
          <div className="sticky top-32">{panel}</div>
        </aside>

        <div className="min-w-0">
          {chips.length > 0 && (
            <div className="mb-5 flex flex-wrap items-center gap-2">
              {chips.map((chip) => (
                <button key={chip.key} type="button" onClick={() => set(chip.clear)} className="inline-flex items-center gap-1.5 rounded-full bg-brand-50 px-3 py-1 text-sm font-medium text-brand-800 hover:bg-brand-100">
                  {chip.label}
                  <X className="size-3.5" aria-label="Remove filter" />
                </button>
              ))}
              <button type="button" onClick={() => setParams(new URLSearchParams())} className="text-sm font-medium text-stone-500 underline-offset-2 hover:text-stone-800 hover:underline">
                Clear all
              </button>
            </div>
          )}

          {results.isError ? (
            <ErrorState error={results.error} onRetry={() => results.refetch()} title="Could not load products" />
          ) : results.data && results.data.content.length === 0 ? (
            <EmptyState
              icon={<SearchX className="size-6" />}
              title="No products match"
              description="Try a different search term or remove some filters."
              action={<Button variant="outline" onClick={() => setParams(new URLSearchParams())}>Clear filters</Button>}
            />
          ) : (
            <div className={cn('transition-opacity', results.isPlaceholderData && 'opacity-60')}>
              <ProductGrid products={results.data?.content} loading={results.isLoading} count={12} />
            </div>
          )}

          {results.data && (
            <div className="mt-10">
              <Pagination
                page={results.data.number}
                totalPages={results.data.totalPages}
                onChange={(p) => {
                  set({ page: p === 0 ? null : String(p + 1) });
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
              />
            </div>
          )}
        </div>
      </div>

      <Drawer open={filtersOpen} onClose={() => setFiltersOpen(false)} title="Filters">
        <div className="p-4">{panel}</div>
        <div className="sticky bottom-0 border-t border-stone-100 bg-white p-4">
          <Button className="w-full" onClick={() => setFiltersOpen(false)}>
            Show {total !== undefined ? formatNumber(total) : ''} products
          </Button>
        </div>
      </Drawer>
    </div>
  );
}
