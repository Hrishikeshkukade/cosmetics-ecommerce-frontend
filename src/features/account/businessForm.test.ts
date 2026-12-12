import { describe, expect, it } from 'vitest';
import { EMPTY_BUSINESS, toBusinessInput, validateBusiness } from './businessForm';

const valid = { ...EMPTY_BUSINESS, businessName: 'Asha Beauty Parlour', businessType: 'BEAUTY_PARLOUR' as const, address: 'Shop 4, MG Road', city: 'Pune', state: 'Maharashtra', pincode: '411001' };

describe('business form', () => {
  it('accepts a complete form without GSTIN', () => {
    expect(validateBusiness(valid)).toEqual({});
  });

  it('lists every missing required field', () => {
    expect(Object.keys(validateBusiness(EMPTY_BUSINESS)).sort()).toEqual(['address', 'businessName', 'businessType', 'city', 'pincode', 'state']);
  });

  it('checks the GSTIN format, ignoring case', () => {
    expect(validateBusiness({ ...valid, gstin: '27abcde1234f1z5' })).toEqual({});
    expect(validateBusiness({ ...valid, gstin: '27ABCDE1234' }).gstin).toBeDefined();
  });

  it('sends GSTIN in capitals and empty optionals as null', () => {
    expect(toBusinessInput({ ...valid, gstin: ' 27abcde1234f1z5 ' })).toMatchObject({ gstin: '27ABCDE1234F1Z5', registrationNumber: null });
  });
});
