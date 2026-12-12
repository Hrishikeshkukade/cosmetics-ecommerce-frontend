import type { ProductSearch } from '@/api/types';

export const SORTS = {
  newest: { label: 'Newest first', sortBy: 'createdAt', sortOrder: 'desc' },
  popular: { label: 'Best selling', sortBy: 'soldCount', sortOrder: 'desc' },
  'price-asc': { label: 'Price: low to high', sortBy: 'price', sortOrder: 'asc' },
  'price-desc': { label: 'Price: high to low', sortBy: 'price', sortOrder: 'desc' },
  name: { label: 'Name: A to Z', sortBy: 'name', sortOrder: 'asc' },
} as const satisfies Record<string, { label: string; sortBy: ProductSearch['sortBy']; sortOrder: 'asc' | 'desc' }>;

export type SortKey = keyof typeof SORTS;
export const PAGE_SIZE = 24;

const positiveInt = (v: string | null) => {
  const n = Number(v);
  return v && Number.isInteger(n) && n > 0 ? n : undefined;
};
const positiveNumber = (v: string | null) => {
  const n = Number(v);
  return v && Number.isFinite(n) && n >= 0 ? n : undefined;
};

/** URL query string <-> backend search request. The URL is the single source of truth. */
export function searchFromParams(params: URLSearchParams): ProductSearch & { sortKey: SortKey } {
  const sortKey = (params.get('sort') as SortKey) in SORTS ? (params.get('sort') as SortKey) : 'newest';
  const sort = SORTS[sortKey];
  return {
    keyword: params.get('q')?.trim() || undefined,
    categoryId: positiveInt(params.get('category')),
    brandId: positiveInt(params.get('brand')),
    minPrice: positiveNumber(params.get('min')),
    maxPrice: positiveNumber(params.get('max')),
    inStockOnly: params.get('stock') === '1' || undefined,
    sortBy: sort.sortBy,
    sortOrder: sort.sortOrder,
    page: Math.max(0, (positiveInt(params.get('page')) ?? 1) - 1),
    size: PAGE_SIZE,
    sortKey,
  };
}
