import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { jsonResponse, product, renderApp, signIn } from '@/test/render';
import DashboardPage from './DashboardPage';

vi.mock('@/features/admin/charts', () => ({ RevenueBars: () => <div data-testid="chart" /> }));

const order = { id: 7, orderNumber: 'ORD-7', status: 'CONFIRMED', total: 1800, createdAt: '2026-12-10T05:00:00', items: 2 };
const dashboard = {
  spendThisMonth: 1800, spendLastMonth: 1200, openOrders: 1, lastOrderDate: '2026-12-10',
  currentOrders: [order], recentOrders: [order], monthlySpend: [{ month: '2026-12', total: 1800 }],
  topBrands: [{ brand: 'Salon Pro', total: 1800 }],
  frequentProducts: [{ productId: 3, name: 'Argan Hair Serum', units: 24, orders: 3, lastOrdered: '2026-12-10' }],
};

describe('Customer dashboard', () => {
  beforeEach(() => signIn('CUSTOMER'));
  afterEach(() => vi.restoreAllMocks());

  it('shows spend, open orders and lets the customer reorder a frequent product', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = String(input).replace(/^.*\/api/, '');
      if (url === '/account/dashboard') return jsonResponse(200, dashboard);
      if (url.startsWith('/credit/my')) return jsonResponse(200, { summary: { businessId: 1, businessName: 'B', enabled: true, creditLimit: 50000, outstanding: 5000, available: 45000, overdue: 0, paymentTermsDays: 30 }, transactions: { content: [] } });
      if (url.startsWith('/assistant/recommendations')) return jsonResponse(200, []);
      if (url === '/products/3') return jsonResponse(200, product({ id: 3, name: 'Argan Hair Serum', minOrderQuantity: 6 }));
      return jsonResponse(200, {});
    });
    renderApp([{ path: '/', element: <DashboardPage /> }]);

    expect(await screen.findByText('+50% vs last month')).toBeInTheDocument();
    expect(screen.getByText('Credit available')).toBeInTheDocument();
    expect(screen.getAllByText('ORD-7')).toHaveLength(2);
    await userEvent.click(screen.getByRole('button', { name: 'Add to cart' }));
    await waitFor(() => expect(JSON.parse(localStorage.getItem('ssd.cart.v1') ?? '[]')).toHaveLength(1));
  });

  it('shows friendly empty states for a new business', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = String(input).replace(/^.*\/api/, '');
      if (url === '/account/dashboard') return jsonResponse(200, { ...dashboard, spendThisMonth: 0, spendLastMonth: 0, openOrders: 0, lastOrderDate: null, currentOrders: [], recentOrders: [], frequentProducts: [], topBrands: [] });
      if (url.startsWith('/credit/my')) return jsonResponse(404, { message: 'none' });
      if (url.startsWith('/assistant/recommendations')) return jsonResponse(200, []);
      return jsonResponse(200, {});
    });
    renderApp([{ path: '/', element: <DashboardPage /> }]);
    expect(await screen.findByText('None yet')).toBeInTheDocument();
    expect(screen.getByText('Nothing in progress.')).toBeInTheDocument();
    expect(screen.getByText('Not enabled')).toBeInTheDocument();
  });
});
