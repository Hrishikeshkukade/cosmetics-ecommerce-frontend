import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { AssistantAnswer } from '@/api/types';
import { jsonResponse, product, renderApp, signIn } from '@/test/render';
import AssistantPage from './AssistantPage';

const card = { id: 1, sku: 'SSD-000001', name: 'Argan Hair Serum', brand: 'Salon Pro', category: 'Hair Care', size: '100 ml',
  unitPrice: 600, mrp: 750, minOrderQuantity: 6, inStock: 40, scheme: 'Buy 10, get 2 free', reason: 'You ordered it 2 time(s)' };
const answer = (a: Partial<AssistantAnswer>): AssistantAnswer =>
  ({ text: 'Here you go', products: [], table: null, proposal: null, engine: 'RULES', toolsUsed: [], refused: false, ...a });

describe('AssistantPage', () => {
  beforeEach(() => signIn('CUSTOMER'));
  afterEach(() => vi.restoreAllMocks());

  it('shows server data as cards and only touches the cart when the person presses the button', async () => {
    const calls: string[] = [];
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      const url = String(input).replace(/^.*\/api/, '');
      calls.push(`${init?.method ?? 'GET'} ${url}`);
      if (url === '/assistant/chat') return jsonResponse(200, answer({ products: [card] }));
      if (url === '/products/1') return jsonResponse(200, product({ id: 1, name: 'Argan Hair Serum', minOrderQuantity: 6 }));
      return jsonResponse(200, {});
    });
    renderApp([{ path: '/', element: <AssistantPage /> }]);

    await userEvent.type(screen.getByLabelText('Your question'), 'a serum for dry hair');
    await userEvent.click(screen.getByRole('button', { name: 'Ask' }));

    expect(await screen.findByText('Argan Hair Serum')).toBeInTheDocument();
    expect(screen.getByText(/Buy 10, get 2 free/)).toBeInTheDocument();
    expect(screen.getByText(/min\. 6/)).toBeInTheDocument();
    expect(calls).toEqual(['POST /assistant/chat']);          // nothing else happened yet

    await userEvent.click(screen.getByRole('button', { name: 'Add to cart' }));
    await waitFor(() => {
      const lines = JSON.parse(localStorage.getItem('ssd.cart.v1') ?? '[]');
      expect(lines).toHaveLength(1);
      expect(lines[0].quantity).toBe(6);                        // starts at the minimum order quantity
    });
    expect(calls).toContain('GET /products/1');
  });

  it('asks for confirmation before a suggested set goes into the cart', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = String(input).replace(/^.*\/api/, '');
      if (url === '/assistant/chat') {
        return jsonResponse(200, answer({ proposal: { title: 'Bridal set', budget: 10000, total: 3600, notFound: [], items: [{ product: card, quantity: 6, lineTotal: 3600 }] } }));
      }
      return jsonResponse(200, product({ id: 1 }));
    });
    renderApp([{ path: '/', element: <AssistantPage /> }]);

    await userEvent.click(screen.getByRole('button', { name: /bridal package/i }));
    await userEvent.click(await screen.findByRole('button', { name: /Add all to cart/ }));

    expect(await screen.findByText('Add this set to your cart?')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(screen.queryByText('Add this set to your cart?')).not.toBeInTheDocument();
  });

  it('shows a refusal and server errors in plain words', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(jsonResponse(429, { error: 'TOO_MANY_REQUESTS', message: "You have used today's 100 assistant questions." }));
    renderApp([{ path: '/', element: <AssistantPage /> }]);
    await userEvent.click(screen.getByRole('button', { name: 'What should I reorder?' }));
    expect(await screen.findByText(/used today's 100/)).toBeInTheDocument();
  });
});
