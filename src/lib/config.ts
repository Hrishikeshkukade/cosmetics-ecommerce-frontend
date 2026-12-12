// Build-time configuration (Vite inlines VITE_* variables). Business details have
// placeholders so the site works before the real values are provided.
const env = import.meta.env;

export const API_BASE_URL: string = env.VITE_API_BASE_URL || 'http://localhost:8083/api';
export const WS_URL: string = env.VITE_WS_URL || API_BASE_URL.replace(/\/api\/?$/, '') + '/ws';

export const BUSINESS = {
  name: 'Shree Samarth Distributors',
  shortName: 'Shree Samarth',
  tagline: 'Wholesale cosmetics & salon supplies',
  email: env.VITE_BUSINESS_EMAIL || 'support@shreesamarthdistributors.com',
  phone: env.VITE_BUSINESS_PHONE || '',
  whatsapp: env.VITE_BUSINESS_WHATSAPP || '',
  address: env.VITE_BUSINESS_ADDRESS || '',
  gstin: env.VITE_BUSINESS_GSTIN || '',
  hours: env.VITE_BUSINESS_HOURS || 'Mon–Sat, 10:00–19:00',
} as const;
