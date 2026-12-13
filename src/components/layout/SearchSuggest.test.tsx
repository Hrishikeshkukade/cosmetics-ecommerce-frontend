import { afterEach, describe, expect, it, vi } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { jsonResponse, product, renderApp } from '@/test/render';
import { StoreLayout } from './StoreLayout';

describe('Search suggestions', () => {
  afterEach(() => vi.restoreAllMocks());

  it('suggests products while typing and opens the one chosen with the keyboard', async () => {
    const spy = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = String(input).replace(/^.*\/api/, '');
      if (url === '/products/search') return jsonResponse(200, { content: [product({ id: 5, name: 'Argan Hair Serum' })], totalElements: 1, totalPages: 1, number: 0, size: 5 });
      return jsonResponse(200, []);
    });
    renderApp([{ element: <StoreLayout />, children: [{ path: '/', element: <p>home</p> }, { path: '/products/:id', element: <p>product page</p> }] }]);

    const box = screen.getAllByRole('combobox', { name: 'Search products' })[0]!;
    await userEvent.type(box, 'a');
    expect(spy.mock.calls.some(([u]) => String(u).includes('/products/search'))).toBe(false); // too short
    await userEvent.type(box, 'rg');
    expect(await screen.findByRole('option', { name: /Argan Hair Serum/ })).toBeInTheDocument();
    await userEvent.keyboard('{ArrowDown}{Enter}');
    expect(await screen.findByText('product page')).toBeInTheDocument();
  });
});
