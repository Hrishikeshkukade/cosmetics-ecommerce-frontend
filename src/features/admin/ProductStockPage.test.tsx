import { afterEach, describe, expect, it, vi } from 'vitest';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { Batch, ProductStock } from '@/api/types';
import { jsonResponse, renderApp } from '@/test/render';
import ProductStockPage from './ProductStockPage';

const batch = (b: Partial<Batch>): Batch => ({
  id: 1, batchNumber: 'B-1', expiryDate: null, daysToExpiry: null, status: 'AVAILABLE', quantityReceived: 10,
  quantityRemaining: 10, unitCost: null, supplier: null, receivedAt: '2026-12-01T10:00:00', ...b,
});

const stock: ProductStock = {
  productId: 7, name: 'Vitamin C Serum', sku: 'SSD-000007', isActive: true, stockQuantity: 14, alertLevel: 10,
  usesDefaultAlertLevel: true, minOrderQuantity: 1,
  batches: [
    batch({ id: 11, batchNumber: 'SOON', expiryDate: '2027-01-05', daysToExpiry: 24, status: 'EXPIRING_SOON', quantityRemaining: 4 }),
    batch({ id: 12, batchNumber: 'LATER', expiryDate: '2028-06-30', daysToExpiry: 566, quantityRemaining: 10 }),
    batch({ id: 13, batchNumber: 'OLD', status: 'EMPTY', quantityRemaining: 0 }),
  ],
  recentMovements: [],
};

/** Answers GET with the stock and records every write. */
function mockApi() {
  const writes: { url: string; body: unknown }[] = [];
  vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
    const url = String(input);
    if (init?.method === 'POST') {
      writes.push({ url, body: JSON.parse(String(init.body)) });
      return jsonResponse(200, batch({ id: 11, batchNumber: 'SOON', quantityRemaining: 2 }));
    }
    return jsonResponse(200, stock);
  });
  return writes;
}

const renderPage = () => renderApp([{ path: '/admin/products/:id/stock', element: <ProductStockPage /> }], '/admin/products/7/stock');

describe('ProductStockPage', () => {
  afterEach(() => vi.restoreAllMocks());

  it('lists batches in selling order and hides used-up ones', async () => {
    mockApi();
    renderPage();
    expect(await screen.findByRole('heading', { name: 'Vitamin C Serum' })).toBeInTheDocument();
    const rows = screen.getAllByRole('row').slice(1);
    expect(rows.map((r) => within(r).getAllByRole('cell')[0]!.textContent)).toEqual(['SOON', 'LATER']);
    expect(screen.getByText('Sold next from').parentElement).toHaveTextContent('SOON');
    await userEvent.click(screen.getByLabelText('Show 1 used-up'));
    expect(screen.getByText('OLD')).toBeInTheDocument();
  });

  it('removes units with a reason, and refuses more than the batch has', async () => {
    const writes = mockApi();
    renderPage();
    await userEvent.click(await screen.findByRole('button', { name: 'Adjust batch SOON' }));
    const dialog = screen.getByRole('dialog');
    await userEvent.type(within(dialog).getByLabelText(/Units/), '5');
    await userEvent.selectOptions(within(dialog).getByLabelText(/Reason/), 'DAMAGED');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Save adjustment' }));
    expect(within(dialog).getByText('This batch has only 4 units')).toBeInTheDocument();
    expect(writes).toHaveLength(0);

    await userEvent.clear(within(dialog).getByLabelText(/Units/));
    await userEvent.type(within(dialog).getByLabelText(/Units/), '2');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Save adjustment' }));
    expect(await screen.findByText('Stock adjusted')).toBeInTheDocument();
    expect(writes).toEqual([{ url: expect.stringContaining('/admin/inventory/batches/11/adjustments'), body: { change: -2, reason: 'DAMAGED' } }]);
  });

  it('only offers reasons that fit the direction', async () => {
    mockApi();
    renderPage();
    await userEvent.click(await screen.findByRole('button', { name: 'Adjust batch LATER' }));
    const dialog = screen.getByRole('dialog');
    await userEvent.click(within(dialog).getByRole('radio', { name: 'Add units' }));
    const options = within(within(dialog).getByLabelText(/Reason/)).getAllByRole('option').map((o) => o.textContent);
    expect(options).toEqual(['Choose…', 'Found', 'Stock count correction', 'Other (explain in the note)']);
  });

  it('receives a new batch', async () => {
    const writes = mockApi();
    renderPage();
    await userEvent.click(await screen.findByRole('button', { name: 'Receive stock' }));
    const dialog = screen.getByRole('dialog');
    await userEvent.type(within(dialog).getByLabelText(/Batch \/ lot number/), 'LOT-77');
    await userEvent.type(within(dialog).getByLabelText(/Quantity received/), '24');
    await userEvent.type(within(dialog).getByLabelText(/Cost per unit/), '120.5');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Receive stock' }));
    expect(await screen.findByText('Stock received')).toBeInTheDocument();
    expect(writes[0]).toEqual({
      url: expect.stringContaining('/admin/inventory/products/7/receipts'),
      body: { batchNumber: 'LOT-77', expiryDate: null, quantity: 24, unitCost: 120.5 },
    });
  });
});
