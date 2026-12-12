import { describe, expect, it } from 'vitest';
import { ORDER_FLOW, ORDER_NEXT_STATUS, ORDER_STATUS_LABEL, canCustomerCancel } from './format';

describe('order lifecycle labels', () => {
  it('has a label and next-step list for every status', () => {
    for (const s of Object.keys(ORDER_STATUS_LABEL)) {
      expect(ORDER_NEXT_STATUS).toHaveProperty(s);
    }
  });
  it('never offers the system-only return statuses as admin actions', () => {
    const all = Object.values(ORDER_NEXT_STATUS).flat();
    expect(all).not.toContain('RETURN_REQUESTED');
    expect(all).not.toContain('RETURNED');
    expect(all).not.toContain('REFUNDED');
  });
  it('flows from pending to delivered', () => {
    expect(ORDER_FLOW[0]).toBe('PENDING');
    expect(ORDER_FLOW.at(-1)).toBe('DELIVERED');
  });
  it('lets customers cancel only before packing starts', () => {
    expect(canCustomerCancel('PENDING')).toBe(true);
    expect(canCustomerCancel('PROCESSING')).toBe(false);
  });
});
