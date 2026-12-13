import type { Product } from '@/api/types';
import { effectivePrice } from '@/lib/format';

/** A cart line keeps a snapshot for display; the server prices the order itself. */
export interface CartLine {
  productId: number;
  name: string;
  brandName?: string;
  imageUrl?: string | null;
  unitPrice: number;
  mrp: number;
  stock: number;
  quantity: number;
  /** Minimum units per order. Missing on carts saved before it existed. */
  minQty?: number;
  /** Free-quantity scheme of the product: for every schemeBuy units, schemeFree come free. */
  schemeBuy?: number | null;
  schemeFree?: number | null;
}

/** Free units a purchase of `quantity` earns under the product's scheme (mirrors Product.freeUnitsFor in the backend). */
export const freeUnits = (scheme: { schemeBuy?: number | null; schemeFree?: number | null }, quantity: number) =>
  scheme.schemeBuy && scheme.schemeFree && scheme.schemeBuy > 0 ? Math.floor(quantity / scheme.schemeBuy) * scheme.schemeFree : 0;

export const minQtyOf = (line: Pick<CartLine, 'minQty'>) => Math.max(1, line.minQty ?? 1);

export type CartAction =
  | { type: 'add'; product: Product; quantity: number }
  | { type: 'setQuantity'; productId: number; quantity: number }
  | { type: 'remove'; productId: number }
  | { type: 'refresh'; products: Product[] }
  | { type: 'clear' };

export const MAX_LINE_QUANTITY = 10000; // backend limit per line
export const MAX_LINES = 200; // backend limit per order

// Never below the minimum order: if stock is short of it the line shows a warning instead.
const clampQty = (quantity: number, stock: number, minQty = 1) =>
  Math.max(minQty, Math.min(Math.floor(quantity) || minQty, stock > 0 ? stock : 1, MAX_LINE_QUANTITY));

const lineFrom = (product: Product, quantity: number): CartLine => ({
  productId: product.id,
  name: product.name,
  brandName: product.brand?.name,
  imageUrl: product.imageUrl,
  unitPrice: effectivePrice(product),
  mrp: product.price,
  stock: product.stockQuantity,
  minQty: Math.max(1, product.minOrderQuantity ?? 1),
  schemeBuy: product.schemeBuyQty,
  schemeFree: product.schemeFreeQty,
  quantity: clampQty(quantity, product.stockQuantity, Math.max(1, product.minOrderQuantity ?? 1)),
});

export function cartReducer(lines: CartLine[], action: CartAction): CartLine[] {
  switch (action.type) {
    case 'add': {
      if (action.product.stockQuantity <= 0) return lines;
      const existing = lines.find((l) => l.productId === action.product.id);
      if (existing) {
        const updated = lineFrom(action.product, existing.quantity + action.quantity);
        return lines.map((l) => (l.productId === action.product.id ? updated : l));
      }
      if (lines.length >= MAX_LINES) return lines;
      return [...lines, lineFrom(action.product, action.quantity)];
    }
    case 'setQuantity':
      return lines.map((l) => (l.productId === action.productId ? { ...l, quantity: clampQty(action.quantity, l.stock, minQtyOf(l)) } : l));
    case 'remove':
      return lines.filter((l) => l.productId !== action.productId);
    case 'refresh': {
      // Update price/stock snapshots from fresh product data; drop products that no longer exist.
      const byId = new Map(action.products.map((p) => [p.id, p]));
      return lines.flatMap((l) => {
        const p = byId.get(l.productId);
        if (!p) return [l];
        if (!p.isActive) return [];
        return [lineFrom(p, l.quantity)];
      });
    }
    case 'clear':
      return [];
  }
}

export function cartTotals(lines: CartLine[]) {
  const subtotal = lines.reduce((sum, l) => sum + l.unitPrice * l.quantity, 0);
  const mrpTotal = lines.reduce((sum, l) => sum + l.mrp * l.quantity, 0);
  const units = lines.reduce((sum, l) => sum + l.quantity, 0);
  return { subtotal, savings: Math.max(0, mrpTotal - subtotal), units, lines: lines.length };
}
