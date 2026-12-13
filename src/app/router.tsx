import { lazy, Suspense, type ComponentType, type ReactNode } from 'react';
import { createBrowserRouter, Navigate } from 'react-router';
import { StoreLayout } from '@/components/layout/StoreLayout';
import { GuestOnly, RequireAdmin, RequireAuth } from '@/components/layout/Guards';
import { PageSpinner } from '@/components/ui/Feedback';
import HomePage from '@/features/catalog/HomePage';
import { RouteError } from './RouteError';

// Everything but the home page is loaded on demand.
const page = (load: () => Promise<{ default: ComponentType }>) => {
  const Component = lazy(load);
  return (
    <Suspense fallback={<PageSpinner />}>
      <Component />
    </Suspense>
  );
};

const guard = (Guard: ComponentType<{ children: ReactNode }>, element: ReactNode) => <Guard>{element}</Guard>;

export const router = createBrowserRouter([
  {
    errorElement: <RouteError />,
    children: [
      {
        element: <StoreLayout />,
        children: [
          { index: true, element: <HomePage /> },
          { path: 'products', element: page(() => import('@/features/catalog/CataloguePage')) },
          { path: 'products/:id', element: page(() => import('@/features/catalog/ProductPage')) },
          { path: 'brands', element: page(() => import('@/features/catalog/BrandsPage')) },
          { path: 'contact', element: page(() => import('@/features/catalog/ContactPage')) },
          { path: 'cart', element: page(() => import('@/features/cart/CartPage')) },
          { path: 'checkout', element: guard(RequireAuth, page(() => import('@/features/checkout/CheckoutPage'))) },
          {
            path: 'account',
            element: guard(RequireAuth, page(() => import('@/features/account/AccountLayout'))),
            children: [
              { index: true, element: page(() => import('@/features/account/ProfilePage')) },
              { path: 'dashboard', element: page(() => import('@/features/account/DashboardPage')) },
              { path: 'orders', element: page(() => import('@/features/account/OrdersPage')) },
              { path: 'orders/:id', element: page(() => import('@/features/account/OrderDetailPage')) },
              { path: 'returns', element: page(() => import('@/features/returns/ReturnsPage')) },
              { path: 'returns/:id', element: page(() => import('@/features/returns/ReturnDetailPage')) },
              { path: 'credit', element: page(() => import('@/features/credit/MyCreditPage')) },
              { path: 'business', element: page(() => import('@/features/account/BusinessPage')) },
              { path: 'saved', element: page(() => import('@/features/account/SavedPage')) },
              { path: 'support', element: page(() => import('@/features/account/SupportPage')) },
              { path: 'assistant', element: page(() => import('@/features/assistant/AssistantPage')) },
            ],
          },
          { path: '*', element: page(() => import('@/pages/NotFoundPage')) },
        ],
      },
      { path: 'verify-email', element: page(() => import('@/features/auth/VerifyEmailPage')) },
      { path: 'login', element: guard(GuestOnly, page(() => import('@/features/auth/LoginPage'))) },
      { path: 'register', element: guard(GuestOnly, page(() => import('@/features/auth/RegisterPage'))) },
      { path: 'register/success', element: page(() => import('@/features/auth/RegisterSuccessPage')) },
      {
        path: 'admin',
        element: guard(RequireAdmin, page(() => import('@/features/admin/AdminLayout'))),
        children: [
          { index: true, element: page(() => import('@/features/admin/DashboardPage')) },
          { path: 'orders', element: page(() => import('@/features/admin/OrdersPage')) },
          { path: 'orders/by-number/:number', element: page(() => import('@/features/admin/OrderByNumberPage')) },
          { path: 'orders/:id', element: page(() => import('@/features/admin/OrderDetailPage')) },
          { path: 'returns', element: page(() => import('@/features/admin/ReturnsAdminPages').then((m) => ({ default: m.AdminReturnsPage }))) },
          { path: 'returns/:id', element: page(() => import('@/features/admin/ReturnsAdminPages').then((m) => ({ default: m.AdminReturnDetailPage }))) },
          { path: 'credit', element: page(() => import('@/features/admin/CreditAdminPages').then((m) => ({ default: m.AdminCreditPage }))) },
          { path: 'credit/:businessId', element: page(() => import('@/features/admin/CreditAdminPages').then((m) => ({ default: m.AdminCreditDetailPage }))) },
          { path: 'products', element: page(() => import('@/features/admin/ProductsPage')) },
          { path: 'products/new', element: page(() => import('@/features/admin/ProductFormPage')) },
          { path: 'products/:id/edit', element: page(() => import('@/features/admin/ProductFormPage')) },
          { path: 'products/:id/stock', element: page(() => import('@/features/admin/ProductStockPage')) },
          { path: 'inventory', element: page(() => import('@/features/admin/InventoryPage')) },
          { path: 'categories', element: page(() => import('@/features/admin/CategoriesPage')) },
          { path: 'brands', element: page(() => import('@/features/admin/BrandsPage')) },
          { path: 'businesses', element: page(() => import('@/features/admin/BusinessesPage')) },
          { path: 'businesses/:id', element: page(() => import('@/features/admin/BusinessDetailPage')) },
          { path: 'pricing', element: page(() => import('@/features/admin/PricingPage')) },
          { path: 'analytics', element: page(() => import('@/features/admin/AnalyticsPage')) },
          { path: 'imports', element: page(() => import('@/features/admin/ImportPage')) },
          // old bookmarks
          { path: 'bulk-upload', element: <Navigate to="/admin/imports" replace /> },
          { path: 'support', element: page(() => import('@/features/admin/SupportPage')) },
          { path: 'email-log', element: page(() => import('@/features/admin/EmailLogPage')) },
          { path: 'assistant', element: page(() => import('@/features/assistant/AssistantPage')) },
          { path: 'audit', element: page(() => import('@/features/admin/AuditPage')) },
          { path: 'team', element: page(() => import('@/features/admin/TeamPage')) },
          { path: '*', element: page(() => import('@/pages/NotFoundPage')) },
        ],
      },
    ],
  },
]);

