import { useState } from 'react';
import { ApiError, errorMessage } from './http';

export type Errors<T> = Partial<Record<keyof T | 'form', string>>;

/** Field-level errors from client validation or the server's fieldErrors. */
export function useFormErrors<T>() {
  const [errors, setErrors] = useState<Errors<T>>({});

  const fromError = (error: unknown, fallback?: string) => {
    if (error instanceof ApiError && Object.keys(error.fieldErrors).length) {
      setErrors({ ...(error.fieldErrors as Errors<T>), form: error.code === 'VALIDATION_ERROR' ? 'Please correct the highlighted fields.' : error.message });
    } else {
      setErrors({ form: errorMessage(error, fallback) } as Errors<T>);
    }
  };

  const clear = (field: keyof T) => setErrors((e) => (e[field] || e.form ? { ...e, [field]: undefined, form: undefined } : e));

  return { errors, setErrors, fromError, clear };
}

export const isEmail = (v: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim());
export const isIndianPhone = (v: string) => /^(\+91[\s-]?)?[6-9]\d{9}$/.test(v.replace(/\s/g, ''));
export const isPincode = (v: string) => /^[1-9]\d{5}$/.test(v.trim());

export const INDIAN_STATES = [
  'Andaman and Nicobar Islands', 'Andhra Pradesh', 'Arunachal Pradesh', 'Assam', 'Bihar', 'Chandigarh', 'Chhattisgarh',
  'Dadra and Nagar Haveli and Daman and Diu', 'Delhi', 'Goa', 'Gujarat', 'Haryana', 'Himachal Pradesh', 'Jammu and Kashmir',
  'Jharkhand', 'Karnataka', 'Kerala', 'Ladakh', 'Lakshadweep', 'Madhya Pradesh', 'Maharashtra', 'Manipur', 'Meghalaya',
  'Mizoram', 'Nagaland', 'Odisha', 'Puducherry', 'Punjab', 'Rajasthan', 'Sikkim', 'Tamil Nadu', 'Telangana', 'Tripura',
  'Uttar Pradesh', 'Uttarakhand', 'West Bengal',
];
