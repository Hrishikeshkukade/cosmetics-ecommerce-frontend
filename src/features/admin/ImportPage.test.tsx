import { afterEach, describe, expect, it, vi } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ImportJob } from '@/api/types';
import { jsonResponse, renderApp } from '@/test/render';
import ImportPage from './ImportPage';

const job = (j: Partial<ImportJob>): ImportJob => ({
  id: 5, fileName: 'stock.xlsx', status: 'PREVIEW', totalRows: 3, validRows: 2, errorRows: 1, createRows: 1, updateRows: 1,
  receiveRows: 1, receiveUnits: 48, processedRows: 0, importedRows: 0, failedRows: 0, failureMessage: null,
  createdAt: '2026-12-12T10:00:00', startedAt: null, finishedAt: null,
  problems: [{ row: 4, action: 'CREATE', status: 'INVALID', sku: null, name: 'Rose toner', category: 'Toners', brand: null, mrp: null,
    receiveQuantity: null, batchNumber: null, expiryDate: null, errors: ['Brand: required for a new product'] }],
  problemCount: 1,
  sample: [{ row: 2, action: 'UPDATE', status: 'VALID', sku: 'SSD-000001', name: null, category: null, brand: null, mrp: 499,
    receiveQuantity: 48, batchNumber: 'L-9', expiryDate: '2028-01-31', errors: [] }],
  ...j,
});

describe('ImportPage', () => {
  afterEach(() => vi.restoreAllMocks());

  it('previews the file, imports on confirmation and shows the result', async () => {
    const calls: string[] = [];
    let confirmed = false;
    let polls = 0;
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      const url = String(input);
      calls.push(`${init?.method ?? 'GET'} ${url.replace(/^.*\/api/, '')}`);
      if (url.endsWith('/admin/imports')) return jsonResponse(200, []);
      if (url.endsWith('/admin/imports/products')) return jsonResponse(201, job({}));
      if (url.endsWith('/confirm')) {
        confirmed = true;
        return jsonResponse(200, job({ status: 'RUNNING', startedAt: '2026-12-12T10:01:00' }));
      }
      if (!confirmed) return jsonResponse(200, job({}));
      // polling after confirmation: running once, then finished
      polls += 1;
      return jsonResponse(200, polls < 2
        ? job({ status: 'RUNNING', processedRows: 1 })
        : job({ status: 'COMPLETED', processedRows: 2, importedRows: 2, finishedAt: '2026-12-12T10:01:05' }));
    });

    renderApp([{ path: '/admin/imports', element: <ImportPage /> }], '/admin/imports');
    const file = new File(['x'], 'stock.xlsx', { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
    await userEvent.upload(screen.getByLabelText('Excel file'), file);

    // preview: nothing saved yet, problems and sample rows visible
    expect(await screen.findByText('Nothing has been saved yet. Check the numbers below, then import.')).toBeInTheDocument();
    expect(screen.getByText('Brand: required for a new product')).toBeInTheDocument();
    expect(screen.getByText('SSD-000001')).toBeInTheDocument();
    expect(calls.some((c) => c.includes('confirm'))).toBe(false);

    await userEvent.click(screen.getByRole('button', { name: 'Import 2 rows' }));
    expect(await screen.findByRole('progressbar')).toBeInTheDocument();
    expect(await screen.findByText('Import another file', {}, { timeout: 5000 })).toBeInTheDocument();
    expect(screen.getByText('Imported').nextSibling).toHaveTextContent('2');
    expect(calls).toContain('POST /admin/imports/5/confirm');
  });

  it('refuses a file that is not a spreadsheet without uploading it', async () => {
    const fetch = vi.spyOn(globalThis, 'fetch').mockResolvedValue(jsonResponse(200, []));
    renderApp([{ path: '/admin/imports', element: <ImportPage /> }], '/admin/imports');
    await userEvent.upload(screen.getByLabelText('Excel file'), new File(['a,b'], 'stock.pdf', { type: 'application/pdf' }), { applyAccept: false });
    expect(await screen.findByText(/Choose an Excel file/)).toBeInTheDocument();
    expect(fetch.mock.calls.every(([u]) => !String(u).endsWith('/admin/imports/products'))).toBe(true);
  });
});
