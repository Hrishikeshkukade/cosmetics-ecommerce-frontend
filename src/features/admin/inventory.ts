import type { AdjustmentReason, BatchStatus, MovementType, ReceiveStockInput, StockAlertReason } from '@/api/types';

type Tone = 'neutral' | 'brand' | 'accent' | 'success' | 'warning' | 'danger' | 'info';

export const MOVEMENT_LABEL: Record<MovementType, string> = {
  OPENING: 'Opening stock',
  RECEIPT: 'Received',
  SALE: 'Sold',
  SALE_CANCELLED: 'Order cancelled',
  ADJUSTMENT: 'Adjusted',
  EXPIRED: 'Expired',
};

export const MOVEMENT_TONE: Record<MovementType, Tone> = {
  OPENING: 'neutral',
  RECEIPT: 'success',
  SALE: 'brand',
  SALE_CANCELLED: 'info',
  ADJUSTMENT: 'warning',
  EXPIRED: 'danger',
};

/** Mirrors StockMovement.Reason on the server: which way each reason may move stock. */
export const REASONS: { value: AdjustmentReason; label: string; direction: 'in' | 'out' | 'both' }[] = [
  { value: 'DAMAGED', label: 'Damaged', direction: 'out' },
  { value: 'LOST', label: 'Lost / missing', direction: 'out' },
  { value: 'RETURNED_TO_SUPPLIER', label: 'Returned to supplier', direction: 'out' },
  { value: 'SAMPLE', label: 'Used as sample / tester', direction: 'out' },
  { value: 'FOUND', label: 'Found', direction: 'in' },
  { value: 'COUNT_CORRECTION', label: 'Stock count correction', direction: 'both' },
  { value: 'OTHER', label: 'Other (explain in the note)', direction: 'both' },
];

export const REASON_LABEL = Object.fromEntries(REASONS.map((r) => [r.value, r.label])) as Record<AdjustmentReason, string>;

export const reasonsFor = (direction: 'in' | 'out') => REASONS.filter((r) => r.direction === direction || r.direction === 'both');

export const BATCH_STATUS: Record<BatchStatus, { label: string; tone: Tone }> = {
  AVAILABLE: { label: 'Available', tone: 'success' },
  EXPIRING_SOON: { label: 'Expiring soon', tone: 'warning' },
  EXPIRED: { label: 'Expired', tone: 'danger' },
  EMPTY: { label: 'Used up', tone: 'neutral' },
};

export const ALERT_REASON: Record<StockAlertReason, { label: string; tone: Tone }> = {
  OUT_OF_STOCK: { label: 'Out of stock', tone: 'danger' },
  BELOW_ALERT_LEVEL: { label: 'Below alert level', tone: 'warning' },
  RUNNING_OUT: { label: 'Running out', tone: 'accent' },
};

export const signed = (n: number) => (n > 0 ? `+${n.toLocaleString('en-IN')}` : n.toLocaleString('en-IN'));

export function expiryText(days: number | null | undefined): string {
  if (days == null) return 'No expiry';
  if (days < 0) return `Expired ${-days} day${days === -1 ? '' : 's'} ago`;
  if (days === 0) return 'Expires today';
  if (days === 1) return 'Expires tomorrow';
  if (days < 60) return `${days} days left`;
  return `${Math.round(days / 30.4)} months left`;
}

/** Today in the shop's time zone (India), as yyyy-mm-dd: the server decides expiry by this day. */
export function todayInIndia(now = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
}

export interface ReceiveForm {
  batchNumber: string;
  expiryDate: string;
  quantity: string;
  unitCost: string;
  supplier: string;
  note: string;
}

export const emptyReceiveForm = (): ReceiveForm => ({ batchNumber: '', expiryDate: '', quantity: '', unitCost: '', supplier: '', note: '' });

const BATCH_PATTERN = /^[A-Za-z0-9][A-Za-z0-9 ._/-]{0,63}$/;

/** Same rules as ReceiveStockRequest on the server, so most mistakes are caught before sending. */
export function validateReceive(f: ReceiveForm, today = todayInIndia()): Partial<Record<keyof ReceiveForm, string>> {
  const e: Partial<Record<keyof ReceiveForm, string>> = {};
  const batch = f.batchNumber.trim();
  if (!batch) e.batchNumber = 'Enter the batch / lot number from the pack';
  else if (!BATCH_PATTERN.test(batch)) e.batchNumber = 'Use letters, digits, spaces and . _ / - only (max 64)';
  if (f.expiryDate && f.expiryDate < today) e.expiryDate = 'This batch has already expired';
  const qty = Number(f.quantity);
  if (!f.quantity || !Number.isInteger(qty) || qty < 1 || qty > 1_000_000) e.quantity = 'Enter a whole number from 1 to 10,00,000';
  if (f.unitCost) {
    const cost = Number(f.unitCost);
    if (!(cost >= 0) || !/^\d+(\.\d{1,2})?$/.test(f.unitCost.trim())) e.unitCost = 'Enter an amount like 245 or 245.50';
  }
  if (f.supplier.length > 200) e.supplier = 'At most 200 characters';
  if (f.note.length > 500) e.note = 'At most 500 characters';
  return e;
}

export const toReceiveInput = (f: ReceiveForm): ReceiveStockInput => ({
  batchNumber: f.batchNumber.trim(),
  expiryDate: f.expiryDate || null,
  quantity: Number(f.quantity),
  unitCost: f.unitCost ? Number(f.unitCost) : null,
  supplier: f.supplier.trim() || undefined,
  note: f.note.trim() || undefined,
});
