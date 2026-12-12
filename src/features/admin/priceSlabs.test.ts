import { describe, expect, it } from 'vitest';
import { validateSlabs, type SlabRow } from './priceSlabs';

const rows = (...pairs: [string, string][]): SlabRow[] => pairs.map(([q, p], i) => ({ key: i, minQuantity: q, unitPrice: p }));

describe('validateSlabs', () => {
  it('accepts decreasing prices for increasing quantities, in any order', () => {
    expect(validateSlabs(rows(['50', '400'], ['10', '450']), 500, 1)).toBeNull();
  });
  it('rejects a slab at or below the minimum order', () => {
    expect(validateSlabs(rows(['6', '450']), 500, 6)).toMatch(/above the minimum order/);
  });
  it('rejects a slab price not below the selling price', () => {
    expect(validateSlabs(rows(['10', '500']), 500, 1)).toMatch(/below the selling price/);
  });
  it('rejects a bigger quantity that is not cheaper', () => {
    expect(validateSlabs(rows(['10', '450'], ['50', '460']), 500, 1)).toMatch(/lower price/);
  });
  it('rejects duplicate quantities', () => {
    expect(validateSlabs(rows(['10', '450'], ['10', '440']), 500, 1)).toMatch(/same quantity/);
  });
});
