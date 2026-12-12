import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { authApi, catalogApi } from './endpoints';
import type { ProductSearch } from './types';
import { useAuth } from '@/lib/auth';

export const qk = {
  categories: ['categories'] as const,
  brands: ['brands'] as const,
  product: (id: number) => ['product', id] as const,
  search: (params: ProductSearch) => ['products', 'search', params] as const,
  featured: ['products', 'featured'] as const,
  topSelling: ['products', 'top'] as const,
  profile: ['me'] as const,
  myBusiness: ['me', 'business'] as const,
  // Prices depend on who is asking (tier, approval), so the buyer is part of the key.
  quote: (buyer: string, items: { productId: number; quantity: number }[]) => ['pricing', buyer, 'quote', items] as const,
  productPricing: (buyer: string, id: number) => ['pricing', buyer, 'product', id] as const,
  myOrders: (page: number) => ['orders', 'mine', page] as const,
  order: (id: number) => ['orders', id] as const,
};

const FIVE_MIN = 5 * 60 * 1000;

export const useCategories = () => useQuery({ queryKey: qk.categories, queryFn: catalogApi.categories, staleTime: FIVE_MIN });
export const useBrands = () => useQuery({ queryKey: qk.brands, queryFn: catalogApi.brands, staleTime: FIVE_MIN });
export const useFeatured = () => useQuery({ queryKey: qk.featured, queryFn: catalogApi.featured, staleTime: 60_000 });
export const useTopSelling = () => useQuery({ queryKey: qk.topSelling, queryFn: catalogApi.topSelling, staleTime: 60_000 });

export const useProduct = (id: number) =>
  useQuery({ queryKey: qk.product(id), queryFn: () => catalogApi.product(id), enabled: Number.isFinite(id) && id > 0 });

export const useProductSearch = (params: ProductSearch) =>
  useQuery({ queryKey: qk.search(params), queryFn: () => catalogApi.search(params), placeholderData: keepPreviousData });

export function useProfile() {
  const { isAuthenticated } = useAuth();
  return useQuery({ queryKey: qk.profile, queryFn: authApi.profile, enabled: isAuthenticated, staleTime: FIVE_MIN });
}
