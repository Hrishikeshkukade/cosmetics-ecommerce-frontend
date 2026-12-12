import type { ReactElement } from 'react';
import { render } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { createMemoryRouter, RouterProvider, type RouteObject } from 'react-router';
import { ToastProvider } from '@/lib/toast';
import { AuthProvider } from '@/lib/auth';
import { CartProvider } from '@/features/cart/CartProvider';
import { SavedProvider } from '@/features/account/SavedProvider';
import { ConfirmProvider } from '@/components/ui/Overlay';
import { setSession } from '@/lib/session';
import type { Product } from '@/api/types';

/** Renders routes inside every app provider, with a fresh query cache. */
export function renderApp(routes: RouteObject[], initialPath = '/') {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  const router = createMemoryRouter(routes, { initialEntries: [initialPath] });
  const utils = render(
    <QueryClientProvider client={queryClient}>
      <ToastProvider>
        <AuthProvider>
          <CartProvider>
            <SavedProvider>
              <ConfirmProvider>
                <RouterProvider router={router} />
              </ConfirmProvider>
            </SavedProvider>
          </CartProvider>
        </AuthProvider>
      </ToastProvider>
    </QueryClientProvider>,
  );
  return { ...utils, router };
}

export const renderElement = (element: ReactElement) => renderApp([{ path: '*', element }]);

export const product = (overrides: Partial<Product> = {}): Product => ({
  id: 1,
  sku: 'SSD-000001',
  name: 'Keratin Shampoo 1L',
  price: 899,
  discountPrice: 799,
  stockQuantity: 25,
  minOrderQuantity: 1,
  isActive: true,
  isFeatured: false,
  viewCount: 0,
  soldCount: 0,
  brand: { id: 1, name: 'Salon Pro', isActive: true },
  category: { id: 1, name: 'Hair Care', isActive: true },
  ...overrides,
});

/** A JWT-shaped token whose payload carries the given expiry (seconds since epoch). */
export const fakeToken = (exp = Math.floor(Date.now() / 1000) + 3600) =>
  `x.${btoa(JSON.stringify({ sub: 'asha', exp })).replace(/=+$/, '')}.y`;

export function signIn(role: 'ADMIN' | 'CUSTOMER' = 'CUSTOMER') {
  setSession({ token: fakeToken(), user: { id: 7, username: 'asha', email: 'asha@example.com', role } });
}

export function jsonResponse(status: number, body: unknown) {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
}
