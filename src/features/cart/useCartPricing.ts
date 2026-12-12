import { useMemo } from 'react';
import { useQuote } from '@/features/pricing/usePricing';
import { useCart } from './CartProvider';
import { minQtyOf, type CartLine } from './cartReducer';

export interface PricedLine extends CartLine {
  /** What this buyer pays per unit: the server quote, or the catalogue snapshot until it arrives. */
  price: number;
  lineTotal: number;
  discountLabel?: string | null;
  belowMinimum: boolean;
}

/** Cart lines priced for the signed-in buyer (tier, slabs, promotions). */
export function useCartPricing() {
  const cart = useCart();
  const items = useMemo(() => cart.lines.map((l) => ({ productId: l.productId, quantity: l.quantity })), [cart.lines]);
  const { quote, line, exact, loading } = useQuote(items);

  return useMemo(() => {
    const lines: PricedLine[] = cart.lines.map((l) => {
      const q = exact ? line(l.productId) : undefined;
      const price = q?.unitPrice ?? l.unitPrice;
      const minQty = q?.minOrderQuantity ?? minQtyOf(l);
      return { ...l, minQty, price, lineTotal: q?.lineTotal ?? price * l.quantity, discountLabel: q?.discountLabel, belowMinimum: l.quantity < minQty };
    });
    const summed = lines.reduce((s, l) => s + l.lineTotal, 0);
    const subtotal = exact && quote ? quote.total : summed;
    const mrpTotal = lines.reduce((s, l) => s + l.mrp * l.quantity, 0);
    return {
      lines,
      subtotal,
      savings: Math.max(0, mrpTotal - subtotal),
      mrpTotal,
      units: lines.reduce((s, l) => s + l.quantity, 0),
      tierName: exact ? quote?.tierName : undefined,
      /** True while the shown prices are not yet the server's for these quantities. */
      pending: !exact && loading,
    };
    // `line` is derived from `quote`, so it needs no separate dependency
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cart.lines, quote, exact, loading]);
}
