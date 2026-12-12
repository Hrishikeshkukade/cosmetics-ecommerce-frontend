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
export type AccountStatus = 'PENDING' | 'APPROVED' | 'REJECTED';

export interface AuthResponse {
  token: string | null;
  type: string;
  id: number;
  username: string;
  email: string;
  role: Role;
  message?: string;
  approvalRequired?: boolean;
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
  address?: string | null;
  city?: string | null;
  state?: string | null;
  zipCode?: string | null;
  country?: string | null;
  approved: boolean;
  accountStatus: AccountStatus;
  approvedAt?: string | null;
  rejectionReason?: string | null;
  createdAt?: string | null;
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
  name: string;
  description?: string | null;
  price: number;
  discountPrice?: number | null;
  stockQuantity: number;
  imageUrl?: string | null;
  category?: Category | null;
  brand?: Brand | null;
  size?: string | null;
  weight?: string | null;
  ingredients?: string | null;
  isActive: boolean;
  isFeatured: boolean;
  viewCount: number;
  soldCount: number;
  version?: number;
}

export interface ProductInput {
  name: string;
  description?: string;
  price: number;
  discountPrice?: number | null;
  stockQuantity: number;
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

export type OrderStatus = 'PENDING' | 'CONFIRMED' | 'PROCESSING' | 'SHIPPED' | 'DELIVERED' | 'CANCELLED';
export type PaymentMethod = 'CASH_ON_DELIVERY' | 'CREDIT_CARD' | 'DEBIT_CARD' | 'UPI' | 'NET_BANKING';
export type PaymentStatus = 'PENDING' | 'PAID' | 'FAILED' | 'REFUNDED';

export interface OrderItem {
  id: number;
  productId: number;
  productName: string;
  productImage?: string | null;
  quantity: number;
  price: number;
  subtotal: number;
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
export interface UserStats { total: number; pending: number; approved: number; rejected: number }

export interface BulkUploadResult {
  totalRows?: number;
  successCount: number;
  errorCount: number;
  errors: string[];
  [key: string]: unknown;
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
  firstName?: string;
  lastName?: string;
  phoneNumber?: string;
  address?: string;
  city?: string;
  state?: string;
  zipCode?: string;
  country?: string;
}
