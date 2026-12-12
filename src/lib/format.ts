import type { AccountStatus, BusinessType, OrderStatus, PaymentMethod, PaymentStatus } from '@/api/types';

const inr = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 });
const inrPaise = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', minimumFractionDigits: 2, maximumFractionDigits: 2 });
const inrCompact = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', notation: 'compact', maximumFractionDigits: 1 });
const num = new Intl.NumberFormat('en-IN');

/** Whole rupees as "₹799"; amounts with paise always show two digits, "₹719.10". */
export const formatPrice = (value: number | null | undefined) => {
  const n = Math.round(Number(value ?? 0) * 100) / 100;
  return (Number.isInteger(n) ? inr : inrPaise).format(n);
};
export const formatCompactPrice = (value: number | null | undefined) => inrCompact.format(Number(value ?? 0));
export const formatNumber = (value: number | null | undefined) => num.format(Number(value ?? 0));

/** Backend sends LocalDateTime without zone, e.g. "2026-12-12T08:47:34.123". */
const toDate = (value: string | Date) => (value instanceof Date ? value : new Date(value));

export const formatDate = (value?: string | null) =>
  value ? toDate(value).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '—';

export const formatDateTime = (value?: string | null) =>
  value ? toDate(value).toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' }) : '—';

export const formatTime = (value?: string | null) =>
  value ? toDate(value).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' }) : '';

/** Effective selling price: the discount price when it is valid. */
export const effectivePrice = (p: { price: number; discountPrice?: number | null }) =>
  p.discountPrice && p.discountPrice > 0 && p.discountPrice < p.price ? p.discountPrice : p.price;

export const discountPercent = (p: { price: number; discountPrice?: number | null }) => {
  const eff = effectivePrice(p);
  return eff < p.price ? Math.round(((p.price - eff) / p.price) * 100) : 0;
};

export const ORDER_STATUS_LABEL: Record<OrderStatus, string> = {
  PENDING: 'Pending',
  CONFIRMED: 'Confirmed',
  PROCESSING: 'Packing',
  SHIPPED: 'Shipped',
  DELIVERED: 'Delivered',
  CANCELLED: 'Cancelled',
};

export const PAYMENT_METHOD_LABEL: Record<PaymentMethod, string> = {
  CASH_ON_DELIVERY: 'Pay on delivery',
  CREDIT_CARD: 'Credit card',
  DEBIT_CARD: 'Debit card',
  UPI: 'UPI',
  NET_BANKING: 'Net banking',
};

export const PAYMENT_STATUS_LABEL: Record<PaymentStatus, string> = {
  PENDING: 'Unpaid',
  PAID: 'Paid',
  FAILED: 'Failed',
  REFUNDED: 'Refunded',
};

/** Mirrors OrderStatus.allowedNext() in the backend. */
export const ORDER_NEXT_STATUS: Record<OrderStatus, OrderStatus[]> = {
  PENDING: ['CONFIRMED', 'PROCESSING', 'SHIPPED', 'CANCELLED'],
  CONFIRMED: ['PROCESSING', 'SHIPPED', 'CANCELLED'],
  PROCESSING: ['SHIPPED', 'CANCELLED'],
  SHIPPED: ['DELIVERED'],
  DELIVERED: [],
  CANCELLED: [],
};

export const ORDER_FLOW: OrderStatus[] = ['PENDING', 'CONFIRMED', 'PROCESSING', 'SHIPPED', 'DELIVERED'];

export const canCustomerCancel = (status: OrderStatus) => status === 'PENDING' || status === 'CONFIRMED';

export const VERIFICATION_LABEL: Record<AccountStatus, string> = {
  PENDING: 'Waiting for review',
  UNDER_REVIEW: 'Under review',
  INFO_REQUESTED: 'More details needed',
  APPROVED: 'Approved',
  REJECTED: 'Not approved',
  SUSPENDED: 'Suspended',
};

export const BUSINESS_TYPE_LABEL: Record<BusinessType, string> = {
  BEAUTY_PARLOUR: 'Beauty parlour',
  SALON: 'Salon',
  SPA: 'Spa',
  COSMETICS_RETAILER: 'Cosmetics shop / retailer',
  MAKEUP_ARTIST: 'Makeup artist',
  DISTRIBUTOR: 'Distributor / wholesaler',
  OTHER: 'Other',
};

/** What happened, in the business's verification history. */
export const HISTORY_ACTION_LABEL: Record<string, string> = {
  SUBMITTED: 'Application submitted',
  RESUBMITTED: 'Details updated and resubmitted',
  REVIEW_STARTED: 'Review started',
  INFO_REQUESTED: 'More details requested',
  APPROVED: 'Approved',
  REJECTED: 'Not approved',
  SUSPENDED: 'Suspended',
  REINSTATED: 'Reactivated',
  DETAILS_UPDATED: 'Details updated',
  PRICE_TIER_CHANGED: 'Price tier changed',
  MIGRATED: 'Imported from the previous system',
};

export const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join('') || '?';
