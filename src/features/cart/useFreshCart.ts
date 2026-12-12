import { useEffect, useMemo } from 'react';
import { useQueries } from '@tanstack/react-query';
import { catalogApi } from '@/api/endpoints';
import { qk } from '@/api/queries';
import { useCart } from './CartProvider';
import { minQtyOf } from './cartReducer';

/**
 * Re-reads every product in the cart so prices and stock shown are current.
 */
export function useFreshCart() {
  const cart = useCart();
  const ids = useMemo(() => cart.lines.map((l) => l.productId).sort((a, b) => a - b), [cart.lines]);
  const results = useQueries({
    queries: ids.map((id) => ({ queryKey: qk.product(id), queryFn: () => catalogApi.product(id), staleTime: 30_000 })),
  });

  const ready = results.length > 0 && results.every((r) => !r.isLoading);
  const fetchedAt = results.map((r) => r.dataUpdatedAt).join(',');
  const { refresh, lines } = cart;

  useEffect(() => {
    if (!ready) return;
    const products = results.flatMap((r) => (r.data ? [r.data] : []));
    const changed = lines.filter((l) => {
      const p = products.find((x) => x.id === l.productId);
      if (!p) return false;
      const unit = p.discountPrice && p.discountPrice > 0 && p.discountPrice < p.price ? p.discountPrice : p.price;
      return unit !== l.unitPrice || p.stockQuantity < l.quantity || !p.isActive || (p.minOrderQuantity ?? 1) !== minQtyOf(l);
    });
    if (changed.length) refresh(products);
    // only when fresh data arrives, not on every cart edit
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, fetchedAt]);

  return { checking: !ready && ids.length > 0, failed: results.some((r) => r.isError) };
}
