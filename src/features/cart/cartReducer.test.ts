import { describe, expect, it } from 'vitest';
import { product } from '@/test/render';
import { cartReducer, cartTotals, type CartLine } from './cartReducer';

const add = (lines: CartLine[], p = product(), quantity = 1) => cartReducer(lines, { type: 'add', product: p, quantity });

describe('cartReducer', () => {
  it('adds a product at its selling price', () => {
    const [line] = add([], product(), 2);
    expect(line).toMatchObject({ productId: 1, quantity: 2, unitPrice: 799, mrp: 899 });
  });

  it('merges repeated adds into one line', () => {
    const lines = add(add([], product(), 2), product(), 3);
    expect(lines).toHaveLength(1);
    expect(lines[0]!.quantity).toBe(5);
  });

  it('never goes above the stock available', () => {
    const lines = add([], product({ stockQuantity: 4 }), 10);
    expect(lines[0]!.quantity).toBe(4);
  });

  it('ignores out-of-stock products', () => {
    expect(add([], product({ stockQuantity: 0 }))).toEqual([]);
  });

  it('clamps quantity edits to 1..stock', () => {
    const lines = add([], product({ stockQuantity: 6 }));
    expect(cartReducer(lines, { type: 'setQuantity', productId: 1, quantity: 0 })[0]!.quantity).toBe(1);
    expect(cartReducer(lines, { type: 'setQuantity', productId: 1, quantity: 99 })[0]!.quantity).toBe(6);
  });

  it('refresh updates prices and drops products taken out of the catalogue', () => {
    let lines = add(add([], product()), product({ id: 2, name: 'Hair Mask' }));
    lines = cartReducer(lines, { type: 'refresh', products: [product({ discountPrice: 749 }), product({ id: 2, isActive: false })] });
    expect(lines).toHaveLength(1);
    expect(lines[0]!.unitPrice).toBe(749);
  });

  it('totals subtotal, savings and units', () => {
    const lines = add([], product(), 3);
    expect(cartTotals(lines)).toEqual({ subtotal: 2397, savings: 300, units: 3, lines: 1 });
  });

  it('keeps a line at or above the minimum order quantity', () => {
    const lines = add([], product({ minOrderQuantity: 6 }), 2);
    expect(lines[0]).toMatchObject({ quantity: 6, minQty: 6 });
    expect(cartReducer(lines, { type: 'setQuantity', productId: 1, quantity: 3 })[0]!.quantity).toBe(6);
  });

  it('treats carts saved before minimum orders existed as minimum 1', () => {
    const old = [{ productId: 1, name: 'x', unitPrice: 10, mrp: 10, stock: 5, quantity: 2 }];
    expect(cartReducer(old, { type: 'setQuantity', productId: 1, quantity: 0 })[0]!.quantity).toBe(1);
  });
});
