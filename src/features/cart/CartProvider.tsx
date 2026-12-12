import { createContext, useCallback, useContext, useEffect, useMemo, useReducer, type ReactNode } from 'react';
import type { Product } from '@/api/types';
import { readJson, writeJson } from '@/lib/storage';
import { useAuth } from '@/lib/auth';
import { cartReducer, cartTotals, type CartAction, type CartLine } from './cartReducer';

const KEY = 'ssd.cart.v1';

interface CartApi {
  lines: CartLine[];
  totals: ReturnType<typeof cartTotals>;
  add: (product: Product, quantity?: number) => void;
  setQuantity: (productId: number, quantity: number) => void;
  remove: (productId: number) => void;
  refresh: (products: Product[]) => void;
  clear: () => void;
  quantityOf: (productId: number) => number;
}

const CartContext = createContext<CartApi | null>(null);

export function CartProvider({ children }: { children: ReactNode }) {
  const [lines, dispatch] = useReducer(cartReducer, undefined, () => readJson<CartLine[]>(KEY, []));
  const { isAuthenticated, ready } = useAuth();

  useEffect(() => writeJson(KEY, lines), [lines]);

  // A shared counter or tablet must not carry one buyer's cart to the next.
  useEffect(() => {
    if (!ready) return; // a page reload restores the sign-in asynchronously: do not mistake that for a sign-out
    if (!isAuthenticated && readJson<boolean>('ssd.cart.owned', false)) {
      dispatch({ type: 'clear' });
      writeJson('ssd.cart.owned', null);
    }
    if (isAuthenticated) writeJson('ssd.cart.owned', true);
  }, [isAuthenticated, ready]);

  const send = useCallback((action: CartAction) => dispatch(action), []);

  const value = useMemo<CartApi>(
    () => ({
      lines,
      totals: cartTotals(lines),
      add: (product, quantity = 1) => send({ type: 'add', product, quantity }),
      setQuantity: (productId, quantity) => send({ type: 'setQuantity', productId, quantity }),
      remove: (productId) => send({ type: 'remove', productId }),
      refresh: (products) => send({ type: 'refresh', products }),
      clear: () => send({ type: 'clear' }),
      quantityOf: (productId) => lines.find((l) => l.productId === productId)?.quantity ?? 0,
    }),
    [lines, send],
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components -- hook belongs with its provider
export function useCart(): CartApi {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error('useCart must be used inside CartProvider');
  return ctx;
}
