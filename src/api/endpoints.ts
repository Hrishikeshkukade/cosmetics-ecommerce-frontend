import { request, download } from '@/lib/http';
import type {
  AdminInput, AuthResponse, Brand, BrandPerformance, BulkUploadResult, Category, ChatMessage, ChatRoom,
  CreateOrderInput, DashboardStats, MonthlyComparison, Order, OrderStats, OrderStatus, OrderSummary, Page,
  Product, ProductInput, ProductSearch, ProfileInput, RevenueSummary, SalesTrend, TopProduct, User, UserStats,
} from './types';

export const authApi = {
  login: (body: { username: string; password: string }) =>
    request<AuthResponse>('/auth/login', { method: 'POST', body, skipAuthRedirect: true }),
  register: (body: { username: string; email: string; password: string; firstName: string; lastName: string; phoneNumber?: string }) =>
    request<AuthResponse>('/auth/register', { method: 'POST', body, skipAuthRedirect: true }),
  profile: () => request<User>('/auth/profile'),
  updateProfile: (body: ProfileInput) => request<User>('/auth/profile', { method: 'PUT', body }),
  changePassword: (body: { currentPassword: string; newPassword: string }) =>
    request<string>('/auth/change-password', { method: 'PUT', body }),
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
  lowStock: (threshold = 10) => request<Product[]>('/admin/products/low-stock', { query: { threshold } }),
  createCategory: (body: Partial<Category>) => request<Category>('/admin/categories', { method: 'POST', body }),
  updateCategory: (id: number, body: Partial<Category>) => request<Category>(`/admin/categories/${id}`, { method: 'PUT', body }),
  deactivateCategory: (id: number) => request<string>(`/admin/categories/${id}`, { method: 'DELETE' }),
  activateCategory: (id: number) => request<string>(`/admin/categories/${id}/activate`, { method: 'PUT' }),
  createBrand: (body: Partial<Brand>) => request<Brand>('/admin/brands', { method: 'POST', body }),
  updateBrand: (id: number, body: Partial<Brand>) => request<Brand>(`/admin/brands/${id}`, { method: 'PUT', body }),
  deactivateBrand: (id: number) => request<string>(`/admin/brands/${id}`, { method: 'DELETE' }),
  activateBrand: (id: number) => request<string>(`/admin/brands/${id}/activate`, { method: 'PUT' }),
  uploadProducts: (file: File) => {
    const form = new FormData();
    form.append('file', file);
    return request<BulkUploadResult>('/admin/bulk-upload/products', { method: 'POST', body: form });
  },
  downloadTemplate: () => download('/admin/bulk-upload/template', 'product-upload-template.xlsx'),
  // orders
  orders: (page = 0, size = 20, status?: OrderStatus) =>
    status
      ? request<Page<Order>>(`/admin/orders/status/${status}`, { query: { page, size } })
      : request<Page<Order>>('/admin/orders', { query: { page, size } }),
  recentOrders: () => request<OrderSummary[]>('/admin/orders/recent'),
  updateOrderStatus: (id: number, status: OrderStatus) =>
    request<Order>(`/admin/orders/${id}/status`, { method: 'PUT', body: { status } }),
  orderStats: () => request<OrderStats>('/admin/stats/orders'),
  // customers
  pendingUsers: () => request<User[]>('/admin/users/pending'),
  users: () => request<User[]>('/admin/users'),
  approveUser: (id: number) => request<User>(`/admin/users/${id}/approve`, { method: 'POST' }),
  rejectUser: (id: number, reason?: string) => request<User>(`/admin/users/${id}/reject`, { method: 'POST', body: { reason } }),
  userStats: () => request<UserStats>('/admin/users/stats'),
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
