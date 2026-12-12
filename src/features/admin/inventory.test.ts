import { describe, expect, it } from 'vitest';
import { emptyReceiveForm, expiryText, reasonsFor, todayInIndia, toReceiveInput, validateReceive } from './inventory';

const form = (changes: Partial<ReturnType<typeof emptyReceiveForm>>) => ({ ...emptyReceiveForm(), batchNumber: 'B-1', quantity: '10', ...changes });

describe('inventory helpers', () => {
  it('offers only the reasons the server accepts for each direction', () => {
    expect(reasonsFor('out').map((r) => r.value)).toEqual(['DAMAGED', 'LOST', 'RETURNED_TO_SUPPLIER', 'SAMPLE', 'COUNT_CORRECTION', 'OTHER']);
    expect(reasonsFor('in').map((r) => r.value)).toEqual(['FOUND', 'COUNT_CORRECTION', 'OTHER']);
  });

  it('checks a stock receipt like the server does', () => {
    expect(validateReceive(form({}), '2026-12-12')).toEqual({});
    expect(validateReceive(form({ batchNumber: ' ' }), '2026-12-12').batchNumber).toBeDefined();
    expect(validateReceive(form({ batchNumber: 'LOT#1' }), '2026-12-12').batchNumber).toBeDefined();
    expect(validateReceive(form({ quantity: '0' }), '2026-12-12').quantity).toBeDefined();
    expect(validateReceive(form({ quantity: '2.5' }), '2026-12-12').quantity).toBeDefined();
    expect(validateReceive(form({ unitCost: '12.345' }), '2026-12-12').unitCost).toBeDefined();
    // sellable through the expiry date: today is fine, yesterday is not
    expect(validateReceive(form({ expiryDate: '2026-12-12' }), '2026-12-12').expiryDate).toBeUndefined();
    expect(validateReceive(form({ expiryDate: '2026-12-11' }), '2026-12-12').expiryDate).toBeDefined();
  });

  it('builds the request without empty optional fields', () => {
    expect(toReceiveInput(form({ batchNumber: ' b-7 ', unitCost: '245.50' }))).toEqual({
      batchNumber: 'b-7', expiryDate: null, quantity: 10, unitCost: 245.5, supplier: undefined, note: undefined,
    });
  });

  it('describes how long a batch has left', () => {
    expect(expiryText(null)).toBe('No expiry');
    expect(expiryText(-1)).toBe('Expired 1 day ago');
    expect(expiryText(0)).toBe('Expires today');
    expect(expiryText(1)).toBe('Expires tomorrow');
    expect(expiryText(45)).toBe('45 days left');
    expect(expiryText(365)).toBe('12 months left');
  });

  it('uses the Indian calendar day for "today"', () => {
    // 20:00 UTC on 11 Dec is already 12 Dec in India
    expect(todayInIndia(new Date('2026-12-11T20:00:00Z'))).toBe('2026-12-12');
  });
});
