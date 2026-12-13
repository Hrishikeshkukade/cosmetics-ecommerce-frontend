// Shapes returned by the Shree Samarth backend (see backend web/dto packages).

export interface Page<T> {
  content: T[];
  totalElements: number;
  totalPages: number;
  number: number;
  size: number;
  first: boolean;
  last: boolean;
}

export type Role = 'ADMIN' | 'CUSTOMER';
/** A business's verification status (admins are always APPROVED). */
export type AccountStatus = 'PENDING' | 'UNDER_REVIEW' | 'INFO_REQUESTED' | 'APPROVED' | 'REJECTED' | 'SUSPENDED';
export type BusinessType =
  | 'BEAUTY_PARLOUR' | 'SALON' | 'SPA' | 'COSMETICS_RETAILER' | 'MAKEUP_ARTIST' | 'DISTRIBUTOR' | 'OTHER';
export type ReviewAction = 'start-review' | 'request-info' | 'approve' | 'reject' | 'suspend' | 'reinstate';

export interface AuthResponse {
  token: string | null;
  type: string;
  id: number;
  username: string;
  email: string;
  role: Role;
  accountStatus: AccountStatus;
  message?: string;
  /** True while the account may not place orders. */
  approvalRequired: boolean;
}

export interface Business {
  id: number;
  businessName: string;
  businessType: BusinessType;
  gstin?: string | null;
  registrationNumber?: string | null;
  address?: string | null;
  city?: string | null;
  state?: string | null;
  pincode?: string | null;
  country: string;
  verificationStatus: AccountStatus;
  /** Latest message from the team: reason for rejection/suspension or what to add. */
  statusNote?: string | null;
  canPurchase: boolean;
  /** Name, type, GSTIN and registration number can be changed. */
  identityEditable: boolean;
  /** Null means the default tier. */
  priceTierId?: number | null;
  submittedAt?: string | null;
  reviewedAt?: string | null;
  createdAt?: string | null;
}

export interface BusinessHistory {
  id: number;
  action: string;
  fromStatus?: AccountStatus | null;
  toStatus: AccountStatus;
  note?: string | null;
  actorName?: string | null;
  byStaff: boolean;
  createdAt: string;
}

export interface BusinessApplication {
  business: Business;
  history: BusinessHistory[];
}

export interface AdminBusiness {
  business: Business;
  owner: User | null;
  history: BusinessHistory[];
}

export type BusinessStats = Record<AccountStatus | 'total', number>;

export interface BusinessDetailsInput {
  businessName: string;
  businessType: BusinessType;
  gstin?: string | null;
  registrationNumber?: string | null;
  address: string;
  city: string;
  state: string;
  pincode: string;
}

export interface RegisterInput {
  username: string;
  email: string;
  password: string;
  firstName: string;
  lastName: string;
  phoneNumber: string;
  business: BusinessDetailsInput;
}

export interface User {
  id: number;
  username: string;
  email: string;
  firstName: string;
  lastName: string;
  phoneNumber?: string | null;
  role: Role;
  isActive: boolean;
  accountStatus: AccountStatus;
  /** False until the person opens the link emailed to them. */
  emailVerified?: boolean;
  createdAt?: string | null;
  /** Null for admins. */
  business?: Business | null;
}

export interface Category {
  id: number;
  name: string;
  description?: string | null;
  imageUrl?: string | null;
  isActive: boolean;
}

export interface Brand {
  id: number;
  name: string;
  description?: string | null;
  logoUrl?: string | null;
  isActive: boolean;
}

export interface Product {
  id: number;
  /** Stock-keeping unit, unique. Generated (SSD-000123) when not given. */
  sku: string;
  name: string;
  description?: string | null;
  price: number;
  discountPrice?: number | null;
  /** Sellable units: the sum of the product's batches. Changed only through inventory. */
  stockQuantity: number;
  /** Smallest quantity per order line. */
  minOrderQuantity: number;
  /** Per-product low-stock alert level; null means the shop-wide default. */
  lowStockThreshold?: number | null;
  imageUrl?: string | null;
  category?: Category | null;
  brand?: Brand | null;
  size?: string | null;
  weight?: string | null;
  ingredients?: string | null;
  gstPercent?: number | null;
  hsnCode?: string | null;
  /** Free-quantity scheme: buy `schemeBuyQty`, get `schemeFreeQty` free (both set, or none). */
  schemeBuyQty?: number | null;
  schemeFreeQty?: number | null;
  isActive: boolean;
  isFeatured: boolean;
  viewCount: number;
  soldCount: number;
  version?: number;
}

export interface ProductInput {
  schemeBuyQty?: number | null;
  schemeFreeQty?: number | null;
  gstPercent?: number | null;
  hsnCode?: string;
  name: string;
  description?: string;
  price: number;
  discountPrice?: number | null;
  /** Empty on create: the next SSD-000123 number. Empty on update: unchanged. */
  sku?: string;
  minOrderQuantity?: number;
  lowStockThreshold?: number | null;
  imageUrl?: string;
  categoryId: number;
  brandId: number;
  size?: string;
  weight?: string;
  ingredients?: string;
  isFeatured?: boolean;
  version?: number;
}

export type SortField = 'createdAt' | 'price' | 'name' | 'soldCount' | 'viewCount';

export interface ProductSearch {
  keyword?: string;
  categoryId?: number;
  brandId?: number;
  minPrice?: number;
  maxPrice?: number;
  inStockOnly?: boolean;
  sortBy?: SortField;
  sortOrder?: 'asc' | 'desc';
  page?: number;
  size?: number;
}

export type OrderStatus =
  | 'PENDING' | 'CONFIRMED' | 'PROCESSING' | 'PACKED' | 'SHIPPED' | 'OUT_FOR_DELIVERY' | 'DELIVERED'
  | 'CANCELLED' | 'RETURN_REQUESTED' | 'RETURNED' | 'REFUNDED';
export type PaymentMethod = 'CASH_ON_DELIVERY' | 'CREDIT_CARD' | 'DEBIT_CARD' | 'UPI' | 'NET_BANKING' | 'CREDIT_ACCOUNT';
export type PaymentStatus = 'PENDING' | 'PAID' | 'FAILED' | 'REFUNDED' | 'ON_CREDIT' | 'PARTIALLY_REFUNDED';

export interface OrderItem {
  id: number;
  productId: number;
  productName: string;
  productImage?: string | null;
  quantity: number;
  price: number;
  subtotal: number;
  gstPercent?: number | null;
  freeQuantity?: number | null;
  mrp?: number | null;
}

export interface Order {
  id: number;
  orderNumber: string;
  userId: number;
  username: string;
  orderItems: OrderItem[];
  totalAmount: number;
  status: OrderStatus;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  shippingAddress: string;
  shippingCity: string;
  shippingState: string;
  shippingZipCode: string;
  shippingCountry: string;
  customerName: string;
  customerPhone: string;
  customerEmail?: string | null;
  notes?: string | null;
  createdAt: string;
  updatedAt?: string | null;
  paymentDueDate?: string | null;
  paymentReference?: string | null;
  history?: OrderHistoryEntry[] | null;
}

export interface OrderHistoryEntry {
  from?: string | null;
  to: OrderStatus;
  changedBy?: string | null;
  reason?: string | null;
  at: string;
}

export interface CreateOrderInput {
  items: { productId: number; quantity: number }[];
  paymentMethod: PaymentMethod;
  shippingAddress: string;
  shippingCity: string;
  shippingState: string;
  shippingZipCode: string;
  shippingCountry: string;
  customerName: string;
  customerPhone: string;
  customerEmail?: string;
  notes?: string;
}

export interface OrderSummary {
  id: number;
  orderNumber: string;
  totalAmount: number;
  status: OrderStatus;
  itemCount: number;
  createdAt: string;
}

export interface OrderStats {
  totalOrders: number;
  pendingOrders: number;
  confirmedOrders: number;
  shippedOrders: number;
  deliveredOrders: number;
  cancelledOrders: number;
  totalRevenue: number;
  todayRevenue: number;
  monthRevenue: number;
}

export interface DashboardStats {
  totalOrders: number;
  pendingOrders: number;
  deliveredOrders: number;
  totalProducts: number;
  lowStockProducts: number;
  outOfStockProducts: number;
  totalRevenue: number;
}

export interface RevenueSummary { today: number; week: number; month: number; total: number }
export interface SalesTrend { dates: string[]; sales: number[] }
export interface MonthlyComparison { months: string[]; sales: number[] }
export interface TopProduct { id: number; name: string; soldCount: number; revenue: number; category: string; brand: string }
export interface BrandPerformance { brands: Record<string, { totalSold: number; totalRevenue: number; productCount: number }> }

// ---- Pricing --------------------------------------------------------------

export interface QuoteLine {
  productId: number;
  quantity: number;
  minOrderQuantity: number;
  mrp: number;
  /** Price before the buyer's discount, after any quantity slab. */
  listUnitPrice: number;
  priceBreakMinQuantity?: number | null;
  discountPercent: number;
  discountLabel?: string | null;
  unitPrice: number;
  lineTotal: number;
}

export interface Quote {
  /** Null for guests and businesses not yet approved. */
  tierName?: string | null;
  lines: QuoteLine[];
  total: number;
}

export interface PriceStep { minQuantity: number; unitPrice: number; discountLabel?: string | null }

export interface ProductPricing {
  productId: number;
  minOrderQuantity: number;
  mrp: number;
  tierName?: string | null;
  steps: PriceStep[];
}

export interface PriceTier {
  id: number;
  code: string;
  name: string;
  discountPercent: number;
  sortOrder: number;
  isDefault: boolean;
  businessCount: number;
}

export interface PriceTierInput {
  code: string;
  name: string;
  discountPercent: number;
  sortOrder?: number;
  isDefault?: boolean;
}

export interface PriceBreak { minQuantity: number; unitPrice: number }

export type DiscountScope = 'ALL' | 'CATEGORY' | 'BRAND';

export interface DiscountRule {
  id: number;
  name: string;
  scope: DiscountScope;
  categoryId?: number | null;
  categoryName?: string | null;
  brandId?: number | null;
  brandName?: string | null;
  priceTierId?: number | null;
  priceTierName?: string | null;
  discountPercent: number;
  startsAt?: string | null;
  endsAt?: string | null;
  isActive: boolean;
  /** Switched on and inside its dates right now. */
  live: boolean;
}

export interface DiscountRuleInput {
  name: string;
  scope: DiscountScope;
  categoryId?: number | null;
  brandId?: number | null;
  priceTierId?: number | null;
  discountPercent: number;
  startsAt?: string | null;
  endsAt?: string | null;
  isActive: boolean;
}

// ---------------------------------------------------------------- inventory

export type BatchStatus = 'AVAILABLE' | 'EXPIRING_SOON' | 'EXPIRED' | 'EMPTY';
export type MovementType = 'OPENING' | 'RECEIPT' | 'SALE' | 'SALE_CANCELLED' | 'ADJUSTMENT' | 'EXPIRED';
export type AdjustmentReason = 'DAMAGED' | 'LOST' | 'FOUND' | 'COUNT_CORRECTION' | 'RETURNED_TO_SUPPLIER' | 'SAMPLE' | 'OTHER';
export type StockAlertReason = 'OUT_OF_STOCK' | 'BELOW_ALERT_LEVEL' | 'RUNNING_OUT';

export interface Batch {
  id: number;
  batchNumber: string;
  /** Date only, "2027-03-31"; null = does not expire. */
  expiryDate: string | null;
  daysToExpiry: number | null;
  status: BatchStatus;
  quantityReceived: number;
  quantityRemaining: number;
  unitCost: number | null;
  supplier: string | null;
  receivedAt: string;
}

export interface StockMovement {
  id: number;
  createdAt: string;
  productId: number;
  productName: string;
  sku: string;
  batchId: number | null;
  batchNumber: string | null;
  type: MovementType;
  /** Signed: positive adds stock, negative removes it. */
  quantity: number;
  balanceAfter: number;
  reason: AdjustmentReason | null;
  note: string | null;
  /** Order number for sales and cancellations. */
  reference: string | null;
  actorName: string | null;
}

export interface ProductStock {
  productId: number;
  name: string;
  sku: string;
  isActive: boolean;
  stockQuantity: number;
  alertLevel: number;
  usesDefaultAlertLevel: boolean;
  minOrderQuantity: number;
  batches: Batch[];
  recentMovements: StockMovement[];
}

export interface StockAlert {
  productId: number;
  name: string;
  sku: string;
  stockQuantity: number;
  alertLevel: number;
  soldLast30Days: number;
  averagePerDay: number;
  /** Days the stock lasts at the last 30 days' pace; null when nothing sold. */
  daysOfCover: number | null;
  reason: StockAlertReason;
}

export interface ExpiringBatch {
  batchId: number;
  productId: number;
  productName: string;
  sku: string;
  batchNumber: string;
  expiryDate: string;
  daysToExpiry: number;
  quantityRemaining: number;
}

export interface InventoryAlerts {
  stock: StockAlert[];
  expiring: ExpiringBatch[];
  recentlyExpired: StockMovement[];
}

export interface InventorySummary {
  outOfStock: number;
  belowAlertLevel: number;
  runningOut: number;
  batchesExpiringIn30Days: number;
  unitsExpiringIn30Days: number;
  unitsExpiredLast30Days: number;
  stockValueAtCost: number;
}

export interface ReceiveStockInput {
  batchNumber: string;
  expiryDate?: string | null;
  quantity: number;
  unitCost?: number | null;
  supplier?: string;
  note?: string;
}

export interface AdjustStockInput {
  change: number;
  reason: AdjustmentReason;
  note?: string;
}

export interface MovementFilter {
  productId?: number;
  type?: MovementType;
  /** Date only, inclusive. */
  from?: string;
  to?: string;
  reference?: string;
  page?: number;
  size?: number;
}

// ---------------------------------------------------------------- product import

export type ImportStatus = 'PREVIEW' | 'RUNNING' | 'COMPLETED' | 'FAILED' | 'CANCELLED';

export interface ImportRow {
  row: number;
  action: 'CREATE' | 'UPDATE';
  status: 'VALID' | 'INVALID' | 'IMPORTED' | 'FAILED';
  sku: string | null;
  name: string | null;
  category: string | null;
  brand: string | null;
  mrp: number | null;
  receiveQuantity: number | null;
  batchNumber: string | null;
  expiryDate: string | null;
  errors: string[];
}

export interface ImportJob {
  id: number;
  fileName: string;
  status: ImportStatus;
  totalRows: number;
  validRows: number;
  errorRows: number;
  createRows: number;
  updateRows: number;
  receiveRows: number;
  receiveUnits: number;
  processedRows: number;
  importedRows: number;
  failedRows: number;
  failureMessage: string | null;
  createdAt: string;
  startedAt: string | null;
  finishedAt: string | null;
  /** First 200 rows with problems; problemCount has the total. */
  problems: ImportRow[];
  problemCount: number;
  /** First valid rows, to show what will be imported. */
  sample: ImportRow[];
}

export interface ImportJobSummary {
  id: number;
  fileName: string;
  status: ImportStatus;
  totalRows: number;
  errorRows: number;
  importedRows: number;
  failedRows: number;
  createdAt: string;
  finishedAt: string | null;
}

export interface ChatRoom {
  id: number;
  userId: number;
  userName: string;
  status: 'ACTIVE' | 'CLOSED';
  createdAt: string;
  lastMessageAt?: string | null;
  unreadCount: number;
}

export interface ChatMessage {
  id: number;
  chatRoomId: number;
  senderId: number;
  senderName: string;
  senderType: 'USER' | 'ADMIN';
  message: string;
  timestamp: string;
  isRead: boolean;
}

export interface AdminInput {
  username: string;
  email: string;
  password?: string;
  firstName: string;
  lastName: string;
  phoneNumber?: string;
}

export interface ProfileInput {
  firstName: string;
  lastName: string;
  phoneNumber?: string;
}

export interface AuditEntry {
  id: number;
  createdAt: string;
  actor: string | null;
  action: string;
  targetType: string | null;
  targetId: string | null;
  details: Record<string, unknown> | null;
  ipAddress: string | null;
  requestId: string | null;
}

export interface PaymentOptions {
  cashOnDelivery: boolean;
  online: boolean;
  credit: CreditSummary | null;
}

export interface CreditSummary {
  businessId: number;
  businessName: string;
  enabled: boolean;
  creditLimit: number;
  outstanding: number;
  available: number;
  overdue: number;
  paymentTermsDays: number;
}

export interface CreditTransaction {
  id: number;
  type: 'CHARGE' | 'PAYMENT' | 'REFUND' | 'ADJUSTMENT';
  amount: number;
  orderNumber?: string | null;
  dueDate?: string | null;
  note?: string | null;
  createdBy?: string | null;
  createdAt: string;
}

export interface CreditAccountView {
  summary: CreditSummary;
  transactions: Page<CreditTransaction>;
}

export type ReturnReason = 'DAMAGED_PRODUCT' | 'WRONG_PRODUCT' | 'EXPIRED_PRODUCT' | 'MISSING_ITEM' | 'DEFECTIVE_PRODUCT' | 'OTHER';
export type ReturnStatus = 'REQUESTED' | 'EVIDENCE_REQUESTED' | 'APPROVED' | 'REJECTED' | 'RECEIVED' | 'REFUNDED' | 'CANCELLED';

export interface ReturnItem {
  id: number;
  orderItemId: number;
  productName: string;
  quantity: number;
  unitPrice: number;
  restock: boolean;
}

export interface ReturnStep {
  from?: string | null;
  to: ReturnStatus;
  changedBy?: string | null;
  note?: string | null;
  at: string;
}

export interface ReturnRequest {
  id: number;
  returnNumber: string;
  orderId: number;
  orderNumber: string;
  customer: string;
  status: ReturnStatus;
  reason: ReturnReason;
  description?: string | null;
  adminNote?: string | null;
  maxRefund: number;
  refundAmount?: number | null;
  refundMethod?: string | null;
  items: ReturnItem[];
  history?: ReturnStep[] | null;
  createdAt: string;
  updatedAt?: string | null;
}

export interface CreateReturnInput {
  orderId: number;
  reason: ReturnReason;
  description?: string;
  items: { orderItemId: number; quantity: number }[];
}

export interface AppNotification {
  id: number;
  type: 'ORDER' | 'RETURN' | 'CREDIT' | 'BUSINESS' | 'STOCK' | string;
  title: string;
  message: string;
  link?: string | null;
  createdAt: string;
  read: boolean;
}

export interface NotificationList {
  unread: number;
  notifications: Page<AppNotification>;
}

export interface EmailLogEntry {
  id: number;
  createdAt: string;
  recipient: string;
  subject: string;
  template?: string | null;
  status: 'SENT' | 'FAILED';
  error?: string | null;
}

/* ---- assistant (Phase 9). All facts shown here come from the server's tools, not from generated text. ---- */
export interface AssistantProduct {
  id: number;
  sku: string;
  name: string;
  brand: string | null;
  category: string | null;
  size: string | null;
  unitPrice: number;
  mrp: number;
  minOrderQuantity: number;
  inStock: number;
  scheme: string | null;
  reason: string | null;
}
export interface AssistantTable { title: string; columns: string[]; rows: string[][] }
export interface AssistantBundleItem { product: AssistantProduct; quantity: number; lineTotal: number }
export interface AssistantProposal { title: string; items: AssistantBundleItem[]; total: number; budget: number; notFound: string[] }
export interface AssistantAnswer {
  text: string;
  products: AssistantProduct[];
  table: AssistantTable | null;
  proposal: AssistantProposal | null;
  engine: 'RULES' | 'LLM';
  toolsUsed: string[];
  refused: boolean;
}

/* ---- dashboards (Phase 10) ---- */
export interface DashboardOrder { id: number; orderNumber: string; status: OrderStatus; total: number; createdAt: string; items: number }
export interface BusinessDashboard {
  spendThisMonth: number;
  spendLastMonth: number;
  openOrders: number;
  lastOrderDate: string | null;
  currentOrders: DashboardOrder[];
  recentOrders: DashboardOrder[];
  monthlySpend: { month: string; total: number }[];
  topBrands: { brand: string; total: number }[];
  frequentProducts: { productId: number; name: string; units: number; orders: number; lastOrdered: string | null }[];
}
export interface Growth { orderDates: string[]; orderCounts: number[]; registrationMonths: string[]; registrationCounts: number[] }
