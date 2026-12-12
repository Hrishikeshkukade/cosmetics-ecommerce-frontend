import type { Business, BusinessDetailsInput, BusinessType } from '@/api/types';
import { GSTIN_PATTERN, isPincode, type Errors } from '@/lib/forms';

export interface BusinessForm {
  businessName: string;
  businessType: BusinessType | '';
  gstin: string;
  registrationNumber: string;
  address: string;
  city: string;
  state: string;
  pincode: string;
}

export const EMPTY_BUSINESS: BusinessForm = {
  businessName: '', businessType: '', gstin: '', registrationNumber: '', address: '', city: '', state: '', pincode: '',
};

export function businessFormFrom(b: Business): BusinessForm {
  return {
    businessName: b.businessName,
    businessType: b.businessType,
    gstin: b.gstin ?? '',
    registrationNumber: b.registrationNumber ?? '',
    address: b.address ?? '',
    city: b.city ?? '',
    state: b.state ?? '',
    pincode: b.pincode ?? '',
  };
}

export function validateBusiness(f: BusinessForm): Errors<BusinessForm> {
  const e: Errors<BusinessForm> = {};
  if (!f.businessName.trim()) e.businessName = 'Enter your business name';
  if (!f.businessType) e.businessType = 'Choose your type of business';
  if (f.gstin.trim() && !GSTIN_PATTERN.test(f.gstin.trim().toUpperCase())) e.gstin = 'Enter a valid 15-character GSTIN, e.g. 27ABCDE1234F1Z5';
  if (!f.address.trim()) e.address = 'Enter the shop address';
  if (!f.city.trim()) e.city = 'Enter the city';
  if (!f.state) e.state = 'Choose the state';
  if (!isPincode(f.pincode)) e.pincode = 'Enter a valid 6-digit pincode';
  return e;
}

export function toBusinessInput(f: BusinessForm): BusinessDetailsInput {
  return {
    businessName: f.businessName.trim(),
    businessType: f.businessType as BusinessType,
    gstin: f.gstin.trim() ? f.gstin.trim().toUpperCase() : null,
    registrationNumber: f.registrationNumber.trim() || null,
    address: f.address.trim(),
    city: f.city.trim(),
    state: f.state,
    pincode: f.pincode.trim(),
  };
}
