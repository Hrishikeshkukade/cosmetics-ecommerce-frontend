import { request, download, type Query } from '@/lib/http';
import type {
  AccountStatus, AdjustStockInput, AdminBusiness, AdminInput, AuthResponse, Batch, Brand, BrandPerformance,
  BusinessApplication, BusinessDetailsInput, BusinessStats, Category, ChatMessage, ChatRoom, CreateOrderInput,
  AuditEntry, DashboardStats, DiscountRule, DiscountRuleInput, ImportJob, ImportJobSummary, InventoryAlerts, InventorySummary,
  MonthlyComparison, MovementFilter, Order, OrderStats, OrderStatus, OrderSummary,
  Page, PriceBreak, PriceTier, PriceTierInput, Product, ProductInput, ProductPricing, ProductSearch, ProductStock,
  ProfileInput, Quote, ReceiveStockInput, RegisterInput, ReviewAction, RevenueSummary, SalesTrend, StockMovement, TopProduct,
  User,
} from './types';

export const authApi = {
  login: (body: { username: string; password: string }) =>
    request<AuthResponse>('/auth/login', { method: 'POST', body, skipAuthRedirect: true }),
  register: (body: RegisterInput) =>
    request<AuthResponse>('/auth/register', { method: 'POST', body, skipAuthRedirect: true }),
  refresh: () => request<AuthResponse>('/auth/refresh', { method: 'POST', skipAuthRedirect: true }),
  logout: () => request<void>('/auth/logout', { method: 'POST', skipAuthRedirect: true }),
  verifyEmail: (token: string) => request<void>('/auth/verify-email', { method: 'POST', body: { token }, skipAuthRedirect: true }),
  resendVerification: () => request<void>('/auth/resend-verification', { method: 'POST' }),
  profile: () => request<User>('/auth/profile'),
  updateProfile: (body: ProfileInput) => request<User>('/auth/profile', { method: 'PUT', body }),
  changePassword: (body: { currentPassword: string; newPassword: string }) =>
    request<string>('/auth/change-password', { method: 'PUT', body }),
};

export const businessApi = {
  mine: () => request<BusinessApplication>('/business'),
  update: (body: BusinessDetailsInput) => request<BusinessApplication>('/business', { method: 'PUT', body }),
};

export const pricingApi = {
  quote: (items: { productId: number; quantity: number }[]) =>
    request<Quote>('/pricing/quote', { method: 'POST', body: { items } }),
  product: (productId: number) => request<ProductPricing>(`/pricing/products/${productId}`),
};

export const catalogApi = {
  search: (body: ProductSearch) => request<Page<Product>>('/products/search', { method: 'POST', body }),
  product: (id: number) => request<Product>(`/products/${id}`),
  featured: () => request<Product[]>('/products/featured'),
  topSelling: () => request<Product[]>('/products/top-selling'),
  categories: () => request<Category[]>('/categories/active'),
  allCategories: () => request<Category[]>('/categories'),
  brands: () => request<Brand[]>('/brands/active'),
  allBrands: () => request<Brand[]>('/brands'),
};

export const orderApi = {
  create: (body: CreateOrderInput) => request<Order>('/orders', { method: 'POST', body }),
  mine: (page = 0, size = 10) => request<Page<Order>>('/orders/my-orders', { query: { page, size } }),
  get: (id: number) => request<Order>(`/orders/${id}`),
  byNumber: (orderNumber: string) => request<Order>(`/orders/order-number/${encodeURIComponent(orderNumber)}`),
  cancel: (id: number) => request<Order>(`/orders/${id}/cancel`, { method: 'PUT' }),
};

export const chatApi = {
  myRoom: () => request<ChatRoom>('/chat/room', { method: 'POST' }),
  rooms: () => request<ChatRoom[]>('/chat/rooms'),
  messages: (roomId: number) => request<ChatMessage[]>(`/chat/room/${roomId}/messages`),
  send: (chatRoomId: number, message: string) => request<ChatMessage>('/chat/send', { method: 'POST', body: { chatRoomId, message } }),
  markRead: (roomId: number) => request<void>(`/chat/room/${roomId}/read`, { method: 'POST' }),
};

export const adminApi = {
  // catalogue
  createProduct: (body: ProductInput) => request<Product>('/admin/products', { method: 'POST', body }),
  updateProduct: (id: number, body: ProductInput) => request<Product>(`/admin/products/${id}`, { method: 'PUT', body }),
  deleteProduct: (id: number) => request<string>(`/admin/products/${id}`, { method: 'DELETE' }),
  /** Active products below their own alert level (or the shop default). */
  lowStock: () => request<Product[]>('/admin/products/low-stock'),
  createCategory: (body: Partial<Category>) => request<Category>('/admin/categories', { method: 'POST', body }),
  updateCategory: (id: number, body: Partial<Category>) => request<Category>(`/admin/categories/${id}`, { method: 'PUT', body }),
  deactivateCategory: (id: number) => request<string>(`/admin/categories/${id}`, { method: 'DELETE' }),
  activateCategory: (id: number) => request<string>(`/admin/categories/${id}/activate`, { method: 'PUT' }),
  createBrand: (body: Partial<Brand>) => request<Brand>('/admin/brands', { method: 'POST', body }),
  updateBrand: (id: number, body: Partial<Brand>) => request<Brand>(`/admin/brands/${id}`, { method: 'PUT', body }),
  deactivateBrand: (id: number) => request<string>(`/admin/brands/${id}`, { method: 'DELETE' }),
  activateBrand: (id: number) => request<string>(`/admin/brands/${id}/activate`, { method: 'PUT' }),
  // orders
  orders: (page = 0, size = 20, status?: OrderStatus) =>
    status
      ? request<Page<Order>>(`/admin/orders/status/${status}`, { query: { page, size } })
      : request<Page<Order>>('/admin/orders', { query: { page, size } }),
  recentOrders: () => request<OrderSummary[]>('/admin/orders/recent'),
  updateOrderStatus: (id: number, status: OrderStatus) =>
    request<Order>(`/admin/orders/${id}/status`, { method: 'PUT', body: { status } }),
  orderStats: () => request<OrderStats>('/admin/stats/orders'),
  // businesses
  businesses: (params: { status?: AccountStatus; q?: string; page?: number; size?: number }) =>
    request<Page<AdminBusiness>>('/admin/businesses', { query: { size: 20, ...params } }),
  businessStats: () => request<BusinessStats>('/admin/businesses/stats'),
  business: (id: number) => request<AdminBusiness>(`/admin/businesses/${id}`),
  reviewBusiness: (id: number, action: ReviewAction, note?: string) =>
    request<AdminBusiness>(`/admin/businesses/${id}/${action}`, { method: 'POST', body: { note: note || null } }),
  assignTier: (businessId: number, tierId: number) =>
    request<void>(`/admin/pricing/businesses/${businessId}/tier`, { method: 'PUT', body: { tierId } }),
  // pricing
  tiers: () => request<PriceTier[]>('/admin/pricing/tiers'),
  createTier: (body: PriceTierInput) => request<PriceTier>('/admin/pricing/tiers', { method: 'POST', body }),
  updateTier: (id: number, body: PriceTierInput) => request<PriceTier>(`/admin/pricing/tiers/${id}`, { method: 'PUT', body }),
  deleteTier: (id: number) => request<void>(`/admin/pricing/tiers/${id}`, { method: 'DELETE' }),
  priceBreaks: (productId: number) => request<PriceBreak[]>(`/admin/pricing/products/${productId}/breaks`),
  savePriceBreaks: (productId: number, breaks: PriceBreak[]) =>
    request<PriceBreak[]>(`/admin/pricing/products/${productId}/breaks`, { method: 'PUT', body: { breaks } }),
  discounts: () => request<DiscountRule[]>('/admin/pricing/discounts'),
  createDiscount: (body: DiscountRuleInput) => request<DiscountRule>('/admin/pricing/discounts', { method: 'POST', body }),
  updateDiscount: (id: number, body: DiscountRuleInput) =>
    request<DiscountRule>(`/admin/pricing/discounts/${id}`, { method: 'PUT', body }),
  deleteDiscount: (id: number) => request<void>(`/admin/pricing/discounts/${id}`, { method: 'DELETE' }),
  // team
  admins: () => request<User[]>('/admin/admins'),
  createAdmin: (body: AdminInput) => request<User>('/admin/admins', { method: 'POST', body }),
  updateAdmin: (id: number, body: AdminInput) => request<User>(`/admin/admins/${id}`, { method: 'PUT', body }),
  deleteAdmin: (id: number) => request<void>(`/admin/admins/${id}`, { method: 'DELETE' }),
  // analytics
  dashboardStats: () => request<DashboardStats>('/admin/analytics/dashboard-stats'),
  revenueSummary: () => request<RevenueSummary>('/admin/analytics/revenue-summary'),
  salesTrend: (days = 30) => request<SalesTrend>('/admin/analytics/sales-trend', { query: { days } }),
  monthly: (months = 6) => request<MonthlyComparison>('/admin/analytics/monthly-comparison', { query: { months } }),
  topProducts: (limit = 10) => request<TopProduct[]>('/admin/analytics/top-products', { query: { limit } }),
  categoryDistribution: () => request<Record<string, number>>('/admin/analytics/category-distribution'),
  brandPerformance: () => request<BrandPerformance>('/admin/analytics/brand-performance'),
  orderStatusDistribution: () => request<Record<string, number>>('/admin/analytics/order-status-distribution'),
};

export const auditApi = {
  search: (query: Query) => request<Page<AuditEntry>>('/admin/audit', { query }),
  actions: () => request<string[]>('/admin/audit/actions'),
};

export const inventoryApi = {
  summary: () => request<InventorySummary>('/admin/inventory/summary'),
  alerts: () => request<InventoryAlerts>('/admin/inventory/alerts'),
  product: (productId: number) => request<ProductStock>(`/admin/inventory/products/${productId}`),
  receive: (productId: number, body: ReceiveStockInput) =>
    request<Batch>(`/admin/inventory/products/${productId}/receipts`, { method: 'POST', body }),
  adjust: (batchId: number, body: AdjustStockInput) =>
    request<Batch>(`/admin/inventory/batches/${batchId}/adjustments`, { method: 'POST', body }),
  movements: ({ page = 0, size = 25, ...filter }: MovementFilter = {}) =>
    request<Page<StockMovement>>('/admin/inventory/movements', { query: { page, size, ...filter } }),
};

export const importApi = {
  template: () => download('/admin/imports/template', 'product-import-template.xlsx'),
  upload: (file: File) => {
    const form = new FormData();
    form.append('file', file);
    return request<ImportJob>('/admin/imports/products', { method: 'POST', body: form });
  },
  recent: () => request<ImportJobSummary[]>('/admin/imports'),
  get: (id: number) => request<ImportJob>(`/admin/imports/${id}`),
  confirm: (id: number) => request<ImportJob>(`/admin/imports/${id}/confirm`, { method: 'POST' }),
  cancel: (id: number) => request<ImportJob>(`/admin/imports/${id}/cancel`, { method: 'POST' }),
  problems: (id: number, fileName: string) =>
    download(`/admin/imports/${id}/problems.csv`, `${fileName.replace(/\.xlsx$/i, '')}-problems.csv`),
};
