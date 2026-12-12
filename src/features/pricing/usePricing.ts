import { useMemo } from 'react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { pricingApi } from '@/api/endpoints';
import { qk } from '@/api/queries';
import type { Product, QuoteLine } from '@/api/types';
import { useAuth } from '@/lib/auth';

const MAX_QUOTE_ITEMS = 200; // backend limit

/** Cache key part for the person asking: guests share one, each signed-in buyer has their own. */
export function useBuyerKey() {
  const { user } = useAuth();
  return user ? `user-${user.id}` : 'guest';
}

type Item = { productId: number; quantity: number };

/**
 * The server's price for each line: quantity slab, tier and promotions applied.
 * The page shows local catalogue prices until the quote arrives, so a slow or
 * failed quote never blocks shopping; the order itself is always priced by the server.
 */
export function useQuote(items: Item[]) {
  const buyer = useBuyerKey();
  const sorted = useMemo(
    () => [...items].filter((i) => i.quantity > 0).sort((a, b) => a.productId - b.productId).slice(0, MAX_QUOTE_ITEMS),
    [items],
  );
  const query = useQuery({
    queryKey: qk.quote(buyer, sorted),
    queryFn: () => pricingApi.quote(sorted),
    enabled: sorted.length > 0,
    staleTime: 60_000,
    placeholderData: keepPreviousData,
    retry: 1,
  });
  const byId = useMemo(() => new Map<number, QuoteLine>((query.data?.lines ?? []).map((l) => [l.productId, l])), [query.data]);
  // A placeholder from earlier quantities is fine for display, but not for totals.
  const exact = !!query.data && !query.isPlaceholderData;
  return { quote: query.data, line: (id: number) => byId.get(id), exact, loading: query.isFetching };
}

/** Buyer prices for a list of products, each at its minimum order quantity. */
export function useListingPrices(products?: Product[]) {
  const items = useMemo(() => (products ?? []).map((p) => ({ productId: p.id, quantity: Math.max(1, p.minOrderQuantity ?? 1) })), [products]);
  return useQuote(items);
}

export function useProductPricing(productId: number) {
  const buyer = useBuyerKey();
  return useQuery({
    queryKey: qk.productPricing(buyer, productId),
    queryFn: () => pricingApi.product(productId),
    enabled: Number.isFinite(productId) && productId > 0,
    staleTime: 60_000,
  });
}
