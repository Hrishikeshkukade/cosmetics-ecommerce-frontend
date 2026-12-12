import type { AccountStatus, BusinessType, OrderStatus, PaymentMethod, PaymentStatus, ReturnReason, ReturnStatus } from '@/api/types';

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

/**
 * The backend sends timestamps without a zone, e.g. "2026-12-12T08:47:34.123",
 * and they are UTC: read them as UTC so they show in the visitor's own time.
 */
const toDate = (value: string | Date) =>
  value instanceof Date ? value : new Date(/T\d{2}:\d{2}(:\d{2}(\.\d+)?)?$/.test(value) ? `${value}Z` : value);

export const formatDate = (value?: string | null) =>
  value ? toDate(value).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '—';

/**
 * A date without a time ("2027-03-31", e.g. an expiry date). Read as a calendar
 * day: `new Date("2027-03-31")` would be UTC midnight and show the previous
 * day west of Greenwich.
 */
export const formatDay = (value?: string | null) => {
  const m = value?.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return value ? formatDate(value) : '—';
  return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
};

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
  PACKED: 'Packed',
  SHIPPED: 'Shipped',
  OUT_FOR_DELIVERY: 'Out for delivery',
  DELIVERED: 'Delivered',
  CANCELLED: 'Cancelled',
  RETURN_REQUESTED: 'Return requested',
  RETURNED: 'Returned',
  REFUNDED: 'Refunded',
};

export const PAYMENT_METHOD_LABEL: Record<PaymentMethod, string> = {
  CASH_ON_DELIVERY: 'Pay on delivery',
  CREDIT_CARD: 'Credit card',
  DEBIT_CARD: 'Debit card',
  UPI: 'UPI',
  NET_BANKING: 'Net banking',
  CREDIT_ACCOUNT: 'Credit account',
};

export const PAYMENT_STATUS_LABEL: Record<PaymentStatus, string> = {
  PENDING: 'Unpaid',
  PAID: 'Paid',
  FAILED: 'Failed',
  REFUNDED: 'Refunded',
  ON_CREDIT: 'On credit',
  PARTIALLY_REFUNDED: 'Partly refunded',
};

/** Mirrors OrderStatus.allowedNext() in the backend, minus the system-only return statuses. */
export const ORDER_NEXT_STATUS: Record<OrderStatus, OrderStatus[]> = {
  PENDING: ['CONFIRMED', 'PROCESSING', 'CANCELLED'],
  CONFIRMED: ['PROCESSING', 'CANCELLED'],
  PROCESSING: ['PACKED', 'CANCELLED'],
  PACKED: ['SHIPPED', 'CANCELLED'],
  SHIPPED: ['OUT_FOR_DELIVERY', 'DELIVERED'],
  OUT_FOR_DELIVERY: ['DELIVERED'],
  DELIVERED: [],
  CANCELLED: [],
  RETURN_REQUESTED: [],
  RETURNED: [],
  REFUNDED: [],
};

export const ORDER_FLOW: OrderStatus[] = ['PENDING', 'CONFIRMED', 'PROCESSING', 'PACKED', 'SHIPPED', 'OUT_FOR_DELIVERY', 'DELIVERED'];

export const canCustomerCancel = (status: OrderStatus) => status === 'PENDING' || status === 'CONFIRMED';

export const RETURN_STATUS_LABEL: Record<ReturnStatus, string> = {
  REQUESTED: 'Requested',
  EVIDENCE_REQUESTED: 'Photos / details needed',
  APPROVED: 'Approved: send goods back',
  REJECTED: 'Rejected',
  RECEIVED: 'Goods received',
  REFUNDED: 'Refunded',
  CANCELLED: 'Cancelled',
};

export const RETURN_REASON_LABEL: Record<ReturnReason, string> = {
  DAMAGED_PRODUCT: 'Damaged product',
  WRONG_PRODUCT: 'Wrong product sent',
  EXPIRED_PRODUCT: 'Expired product',
  MISSING_ITEM: 'Item missing',
  DEFECTIVE_PRODUCT: 'Defective product',
  OTHER: 'Other',
};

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
