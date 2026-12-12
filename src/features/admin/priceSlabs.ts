import type { PriceBreak } from '@/api/types';

export interface SlabRow { key: number; minQuantity: string; unitPrice: string }
let slabKey = 0;
export const newSlabRow = (): SlabRow => ({ key: ++slabKey, minQuantity: '', unitPrice: '' });
export const toRows = (breaks: PriceBreak[]): SlabRow[] =>
  breaks.map((b) => ({ key: ++slabKey, minQuantity: String(b.minQuantity), unitPrice: String(b.unitPrice) }));

/** Mirrors the server rules so mistakes show next to the field instead of after saving. */
export function validateSlabs(rows: SlabRow[], sellingPrice: number, moq: number): string | null {
  const parsed = rows.map((r) => ({ q: Number(r.minQuantity), p: Number(r.unitPrice) }));
  for (const { q, p } of parsed) {
    if (!Number.isInteger(q) || q < 2) return 'Each slab needs a whole-number quantity of 2 or more.';
    if (q <= moq) return `Slab quantities must be above the minimum order (${moq}).`;
    if (!(p > 0)) return 'Each slab needs a price above 0.';
    if (sellingPrice > 0 && p >= sellingPrice) return 'Slab prices must be below the selling price.';
  }
  const sorted = [...parsed].sort((a, b) => a.q - b.q);
  for (let i = 1; i < sorted.length; i++) {
    if (sorted[i].q === sorted[i - 1].q) return 'Two slabs have the same quantity.';
    if (sorted[i].p >= sorted[i - 1].p) return 'A bigger quantity must have a lower price.';
  }
  return null;
}
