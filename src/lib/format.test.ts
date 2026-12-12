import { describe, expect, it } from 'vitest';
import { canCustomerCancel, discountPercent, effectivePrice, formatDateTime, formatDay, formatPrice, initials, ORDER_NEXT_STATUS } from './format';

describe('format', () => {
  it('formats rupees the Indian way', () => {
    expect(formatPrice(123456.5)).toBe('₹1,23,456.50');
    expect(formatPrice(719.1)).toBe('₹719.10');
    expect(formatPrice(799)).toBe('₹799');
  });

  it('uses the discount price only when it is a real discount', () => {
    expect(effectivePrice({ price: 100, discountPrice: 80 })).toBe(80);
    expect(effectivePrice({ price: 100, discountPrice: 120 })).toBe(100);
    expect(effectivePrice({ price: 100, discountPrice: 0 })).toBe(100);
    expect(discountPercent({ price: 899, discountPrice: 799 })).toBe(11);
  });

  it('mirrors the backend order rules', () => {
    expect(ORDER_NEXT_STATUS.SHIPPED).toEqual(['OUT_FOR_DELIVERY', 'DELIVERED']);
    expect(ORDER_NEXT_STATUS.DELIVERED).toEqual([]);
    expect(canCustomerCancel('CONFIRMED')).toBe(true);
    expect(canCustomerCancel('SHIPPED')).toBe(false);
  });

  it('shows a date-only value as that calendar day in any time zone', () => {
    // new Date('2027-03-31') would show 30 Mar west of UTC (run with TZ=America/Los_Angeles to see it)
    expect(formatDay('2027-03-31')).toMatch(/^31 Mar/);
    expect(formatDay(null)).toBe('—');
  });

  it('reads server timestamps as UTC', () => {
    const expected = new Date(Date.UTC(2026, 11, 12, 15, 50)).toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' });
    expect(formatDateTime('2026-12-12T15:50:09.948413')).toBe(expected);
    expect(formatDateTime('2026-12-12T15:50:09Z')).toBe(expected);
  });

  it('builds initials', () => {
    expect(initials('keratin shampoo 1L')).toBe('KS');
    expect(initials('')).toBe('?');
  });
});
