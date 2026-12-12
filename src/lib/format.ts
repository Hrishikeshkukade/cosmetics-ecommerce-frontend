import type { OrderStatus, PaymentMethod, PaymentStatus } from '@/api/types';

const inr = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2, minimumFractionDigits: 0 });
const inrCompact = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', notation: 'compact', maximumFractionDigits: 1 });
const num = new Intl.NumberFormat('en-IN');

export const formatPrice = (value: number | null | undefined) => inr.format(Number(value ?? 0));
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

export const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join('') || '?';
