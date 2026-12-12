import { useState } from 'react';
import { ApiError, errorMessage } from './http';

export type Errors<T> = Partial<Record<keyof T | 'form', string>>;

/** Field-level errors from client validation or the server's fieldErrors. */
export function useFormErrors<T>() {
  const [errors, setErrors] = useState<Errors<T>>({});

  const fromError = (error: unknown, fallback?: string) => {
    if (error instanceof ApiError && Object.keys(error.fieldErrors).length) {
      // Nested fields arrive as "business.gstin": forms use the last part.
      const fields = Object.fromEntries(Object.entries(error.fieldErrors).map(([k, v]) => [k.split('.').pop()!, v]));
      setErrors({ ...(fields as Errors<T>), form: error.code === 'VALIDATION_ERROR' ? 'Please correct the highlighted fields.' : error.message });
    } else {
      setErrors({ form: errorMessage(error, fallback) } as Errors<T>);
    }
  };

  const clear = (field: keyof T) => setErrors((e) => (e[field] || e.form ? { ...e, [field]: undefined, form: undefined } : e));

  return { errors, setErrors, fromError, clear };
}

export const isEmail = (v: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim());
export const isIndianPhone = (v: string) => /^(\+91[\s-]?)?[6-9]\d{9}$/.test(v.replace(/\s/g, ''));
/** "+91 98765 43210" -> "9876543210", the form the server stores. */
export const normalisePhone = (v: string) => v.replace(/[\s-]/g, '').replace(/^\+91/, '');
export const GSTIN_PATTERN = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;
export const isPincode = (v: string) => /^[1-9]\d{5}$/.test(v.trim());

export const INDIAN_STATES = [
  'Andaman and Nicobar Islands', 'Andhra Pradesh', 'Arunachal Pradesh', 'Assam', 'Bihar', 'Chandigarh', 'Chhattisgarh',
  'Dadra and Nagar Haveli and Daman and Diu', 'Delhi', 'Goa', 'Gujarat', 'Haryana', 'Himachal Pradesh', 'Jammu and Kashmir',
  'Jharkhand', 'Karnataka', 'Kerala', 'Ladakh', 'Lakshadweep', 'Madhya Pradesh', 'Maharashtra', 'Manipur', 'Meghalaya',
  'Mizoram', 'Nagaland', 'Odisha', 'Puducherry', 'Punjab', 'Rajasthan', 'Sikkim', 'Tamil Nadu', 'Telangana', 'Tripura',
  'Uttar Pradesh', 'Uttarakhand', 'West Bengal',
];
