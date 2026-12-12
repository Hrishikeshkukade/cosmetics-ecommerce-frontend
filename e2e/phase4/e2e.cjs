// Phase 4 walkthrough: product with opening stock, receive, FEFO sale, adjust, alerts, history, import, mail.
const { chromium } = require('playwright');
const { execFileSync } = require('child_process');
const FE = 'http://localhost:5173';
const API = 'http://localhost:8083/api';
const MAIL = 'http://localhost:8025/api/v1';
const log = (...a) => console.log(...a);
const shot = (page, name) => page.screenshot({ path: `${__dirname}/${name}.png`, fullPage: true });
let failures = 0;

async function api(path, { method = 'GET', body, token } = {}) {
  const r = await fetch(API + path, { method, headers: { 'Content-Type': 'application/json', ...(token && { Authorization: 'Bearer ' + token }) }, body: body && JSON.stringify(body) });
  const t = await r.text();
  if (!r.ok) throw new Error(`${method} ${path} ${r.status} ${t}`);
  return t ? JSON.parse(t) : null;
}
const indiaDay = (plusDays) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date(Date.now() + plusDays * 86400000));
const assert = (cond, msg) => { if (!cond) throw new Error(msg); };

(async () => {
  const browser = await chromium.launch();
  const errors = [];
  const pages = [];
  const watch = (p, tag) => {
    pages.push(p);
    p.setDefaultTimeout(8000);
    p.on('pageerror', (e) => errors.push(`${tag} PAGEERROR ${e.message}`));
    p.on('console', (m) => m.type() === 'error' && !/Failed to load resource/.test(m.text()) && errors.push(`${tag} ${m.text()}`));
  };
  const step = async (name, fn) => {
    try { await fn(); log('PASS', name); } catch (e) { failures++; log('FAIL', name, '-', e.message.split('\n')[0]); for (const [i, pg] of pages.entries()) { try { await pg.screenshot({ path: `${__dirname}/fail-${failures}-${i}.png` }); log('   page', i, pg.url()); } catch {} } }
  };

  const run = Date.now().toString().slice(-6);
  const productName = `E2E Vitamin C Serum ${run}`;
  const late = `LATE-${run}`;
  const soon = `SOON-${run}`;
  const { token: adminToken } = await api('/auth/login', { method: 'POST', body: { username: 'admin', password: (process.env.ADMIN_PASSWORD || 'ChangeMe-Local-123') } });
  await fetch(MAIL + '/messages', { method: 'DELETE' });

  // An approved buyer, set up through the API (the sign-up flow was tested in Phase 3).
  const buyer = 'e2ebuyer' + run;
  await api('/auth/register', { method: 'POST', body: {
    username: buyer, email: `${buyer}@example.com`, password: 'Buyer-Pass-123', firstName: 'Meera', lastName: 'Joshi', phoneNumber: '9876500000',
    business: { businessName: 'Meera Salon ' + run, businessType: 'SALON', address: 'FC Road', city: 'Pune', state: 'Maharashtra', pincode: '411004' },
  } });
  const biz = (await api(`/admin/businesses?q=${buyer}`, { token: adminToken })).content[0].business;
  await api(`/admin/businesses/${biz.id}/start-review`, { method: 'POST', body: {}, token: adminToken });
  await api(`/admin/businesses/${biz.id}/approve`, { method: 'POST', body: {}, token: adminToken });
  const { token: buyerToken } = await api('/auth/login', { method: 'POST', body: { username: buyer, password: 'Buyer-Pass-123' } });

  const admin = await browser.newPage({ viewport: { width: 1366, height: 900 } }); watch(admin, 'admin');
  await step('admin signs in', async () => {
    await admin.goto(FE + '/login');
    await admin.getByLabel('Username').fill('admin');
    await admin.getByLabel('Password', { exact: true }).fill((process.env.ADMIN_PASSWORD || 'ChangeMe-Local-123'));
    await admin.getByRole('button', { name: 'Sign in' }).click();
    await admin.waitForURL(/\/admin/);
  });

  let product;
  await step('add a product with an alert level and opening stock (10 units, expiry in 2 years)', async () => {
    await admin.goto(FE + '/admin/products/new');
    await admin.getByLabel(/^Product name/).fill(productName);
    await admin.getByLabel(/^Category/).selectOption({ label: 'Skin Care' });
    await admin.getByLabel(/^Brand/).selectOption({ label: 'Lumiere' });
    await admin.getByLabel(/^Price \(MRP\)/).fill('650');
    await admin.getByLabel(/^Low-stock alert/).fill('10');
    await admin.getByLabel('I have stock of this product now').check();
    await admin.getByLabel(/^Batch \/ lot number/).fill(late);
    await admin.getByLabel(/^Expiry date/).fill(indiaDay(730));
    await admin.getByLabel(/^Quantity received/).fill('10');
    await admin.getByLabel(/^Cost per unit/).fill('180');
    await shot(admin, '01-new-product-opening-stock');
    await admin.getByRole('button', { name: 'Add product' }).click();
    await admin.waitForURL(/\/admin\/products$/);
    product = (await api(`/products?size=100`)).content.find((p) => p.name === productName)
      ?? (await api('/products/search', { method: 'POST', body: { keyword: productName } })).content[0];
    assert(product, 'product not found');
    assert(/^SSD-\d{6}$/.test(product.sku), 'sku ' + product.sku);
    assert(product.stockQuantity === 10 && product.lowStockThreshold === 10, JSON.stringify(product));
  });

  await step('stock page: receive a batch that expires in 20 days', async () => {
    await admin.goto(`${FE}/admin/products/${product.id}/stock`);
    await admin.getByRole('heading', { name: productName }).waitFor();
    await admin.getByRole('button', { name: 'Receive stock' }).first().click();
    const dialog = admin.getByRole('dialog');
    await dialog.getByLabel(/^Batch \/ lot number/).fill(soon);
    await dialog.getByLabel(/^Expiry date/).fill(indiaDay(20));
    await dialog.getByLabel(/^Quantity received/).fill('5');
    await dialog.getByLabel(/^Supplier/).fill('Lumiere Distributors');
    await dialog.getByRole('button', { name: 'Receive stock' }).click();
    await admin.getByText('Stock received').waitFor();
    await admin.getByRole('cell', { name: soon, exact: true }).first().waitFor();
    // the soon-expiring batch is sold first
    await admin.getByText('Sold next from').locator('..').getByText(soon).waitFor();
    await admin.getByText('Expiring soon').first().waitFor();
    await shot(admin, '02-stock-page-two-batches');
  });

  let order;
  await step('a buyer orders 7: 5 come from the soon batch, 2 from the later one (FEFO)', async () => {
    order = await api('/orders', { method: 'POST', token: buyerToken, body: {
      items: [{ productId: product.id, quantity: 7 }], paymentMethod: 'CASH_ON_DELIVERY', shippingAddress: 'FC Road', shippingCity: 'Pune',
      shippingState: 'Maharashtra', shippingZipCode: '411004', shippingCountry: 'India', customerName: 'Meera Joshi', customerPhone: '9876500000',
    } });
    const s = await api(`/admin/inventory/products/${product.id}`, { token: adminToken });
    const by = Object.fromEntries(s.batches.map((b) => [b.batchNumber, b.quantityRemaining]));
    assert(by[soon] === 0 && by[late] === 8 && s.stockQuantity === 8, JSON.stringify(by));
    const sales = s.recentMovements.filter((m) => m.type === 'SALE');
    assert(sales.length === 2 && sales.every((m) => m.reference === order.orderNumber), JSON.stringify(sales));
  });

  await step('stock page shows the sale, and the order number opens the order', async () => {
    await admin.reload();
    await admin.getByRole('cell', { name: '-5', exact: true }).first().waitFor();
    await admin.getByRole('cell', { name: '-2', exact: true }).first().waitFor();
    await shot(admin, '03-stock-after-sale');
    await admin.getByRole('link', { name: order.orderNumber }).first().click();
    await admin.waitForURL(new RegExp(`/admin/orders/${order.id}$`));
    await admin.getByText(order.orderNumber).first().waitFor();
  });

  await step('adjust: removing more than the batch has is refused; removing 1 damaged works', async () => {
    await admin.goto(`${FE}/admin/products/${product.id}/stock`);
    await admin.getByRole('button', { name: `Adjust batch ${late}` }).click();
    const dialog = admin.getByRole('dialog');
    await dialog.getByLabel(/^Units/).fill('9');
    await dialog.getByLabel(/^Reason/).selectOption('DAMAGED');
    await dialog.getByRole('button', { name: 'Save adjustment' }).click();
    await dialog.getByText('This batch has only 8 units').waitFor();
    await dialog.getByLabel(/^Units/).fill('1');
    await dialog.getByLabel(/^Note/).fill('Cracked bottle');
    await shot(admin, '04-adjust-dialog');
    await dialog.getByRole('button', { name: 'Save adjustment' }).click();
    await admin.getByText('Stock adjusted').waitFor();
    const s = await api(`/admin/inventory/products/${product.id}`, { token: adminToken });
    assert(s.stockQuantity === 7, 'stock ' + s.stockQuantity);
    const adj = s.recentMovements[0];
    assert(adj.type === 'ADJUSTMENT' && adj.quantity === -1 && adj.reason === 'DAMAGED' && adj.actorName, JSON.stringify(adj));
  });

  await step('the server refuses a reason that does not fit (found while removing)', async () => {
    const batchId = (await api(`/admin/inventory/products/${product.id}`, { token: adminToken })).batches.find((b) => b.batchNumber === late).id;
    const r = await fetch(`${API}/admin/inventory/batches/${batchId}/adjustments`, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + adminToken }, body: JSON.stringify({ change: -1, reason: 'FOUND' }) });
    assert(r.status === 400, 'status ' + r.status);
  });

  await step('inventory alerts: the product is below its alert level (7 < 10)', async () => {
    await admin.goto(FE + '/admin/inventory');
    const row = admin.getByRole('row').filter({ hasText: productName });
    await row.getByText('Below alert level').waitFor();
    await shot(admin, '05-inventory-alerts');
  });

  await step('stock history: filter by product and type', async () => {
    await admin.goto(`${FE}/admin/inventory?tab=history&product=${product.id}`);
    await admin.getByText(productName).first().waitFor();
    await admin.getByLabel('Type').selectOption('ADJUSTMENT');
    let rows = 0;
    for (let i = 0; i < 25 && rows !== 2; i++) { await admin.waitForTimeout(200); rows = await admin.getByRole('row').count(); }
    assert(rows === 2, 'rows ' + rows);
    await admin.getByText('Cracked bottle').waitFor();
    await shot(admin, '06-stock-history');
  });

  await step('low-stock email reached the admins (mail inbox)', async () => {
    for (let i = 0; i < 20; i++) {
      const m = await (await fetch(MAIL + '/messages')).json();
      if (m.messages.some((x) => x.Subject.includes('Low stock') && x.Subject.includes(productName))) return;
      await new Promise((r) => setTimeout(r, 500));
    }
    throw new Error('no low-stock mail');
  });

  await step('dashboard shows stock alerts', async () => {
    await admin.goto(FE + '/admin');
    await admin.getByRole('heading', { name: 'Stock alerts' }).waitFor();
    await admin.getByRole('link', { name: productName }).waitFor();
    await shot(admin, '07-dashboard');
  });

  const newSku = 'E2E-IMP-' + run;
  await step('import: download the template, upload a filled file, see the preview', async () => {
    await admin.goto(FE + '/admin/bulk-upload'); // old link redirects
    await admin.waitForURL(/\/admin\/imports$/);
    const [dl] = await Promise.all([admin.waitForEvent('download'), admin.getByRole('button', { name: 'Download template' }).click()]);
    const template = `${__dirname}/downloaded-template.xlsx`;
    await dl.saveAs(template);
    const filled = `${__dirname}/filled-${run}.xlsx`;
    execFileSync('python3', ['-I', `${__dirname}/fill.py`, template, filled, newSku, product.sku]);
    await admin.getByLabel('Excel file').setInputFiles(filled);
    await admin.getByText('Nothing has been saved yet').waitFor();
    await admin.getByText('Brand is required for a new product').waitFor();
    await shot(admin, '08-import-preview');
    assert(!(await api('/products/search', { method: 'POST', body: { keyword: newSku } })).content.length, 'saved before confirm');
  });

  await step('import: confirm, progress, result; stock was added as new batches', async () => {
    await admin.getByRole('button', { name: 'Import 2 rows' }).click();
    await admin.getByRole('button', { name: 'Import another file' }).waitFor({ timeout: 20000 });
    await shot(admin, '09-import-done');
    const created = (await api('/products/search', { method: 'POST', body: { keyword: newSku } })).content[0];
    assert(created && created.stockQuantity === 30 && created.lowStockThreshold === 5, JSON.stringify(created));
    const s = await api(`/admin/inventory/products/${product.id}`, { token: adminToken });
    const imp = s.batches.find((b) => b.batchNumber === 'IMP-2');
    assert(s.stockQuantity === 19 && imp && imp.expiryDate === '2029-01-31' && Number(imp.unitCost) === 300, JSON.stringify(s.batches));
    await admin.getByRole('cell', { name: /filled-/ }).first().waitFor().catch(() => {}); // recent list
  });

  await step('import: problems download is a CSV with the bad row', async () => {
    const [dl] = await Promise.all([admin.waitForEvent('download'), admin.getByRole('button', { name: 'Download problems' }).click()]);
    const path = `${__dirname}/problems-${run}.csv`;
    await dl.saveAs(path);
    const text = require('fs').readFileSync(path, 'utf8');
    assert(text.includes('Toner without brand') && /brand/i.test(text), text.slice(0, 300));
  });

  await step('cancelling the order puts units back into the batches they came from', async () => {
    await api(`/admin/orders/${order.id}/status`, { method: 'PUT', token: adminToken, body: { status: 'CANCELLED' } });
    const s = await api(`/admin/inventory/products/${product.id}`, { token: adminToken });
    const by = Object.fromEntries(s.batches.map((b) => [b.batchNumber, b.quantityRemaining]));
    assert(by[soon] === 5 && by[late] === 9 && s.stockQuantity === 26, JSON.stringify(by));
  });

  await step('customers never see stock admin pages', async () => {
    const r = await fetch(`${API}/admin/inventory/summary`, { headers: { Authorization: 'Bearer ' + buyerToken } });
    assert(r.status === 403, 'status ' + r.status);
    const buyerPage = await browser.newPage(); watch(buyerPage, 'buyer');
    await buyerPage.goto(FE + '/login');
    await buyerPage.getByLabel('Username').fill(buyer);
    await buyerPage.getByLabel('Password', { exact: true }).fill('Buyer-Pass-123');
    await buyerPage.getByRole('button', { name: 'Sign in' }).click();
    await buyerPage.waitForURL((u) => !u.pathname.startsWith('/login'));
    await buyerPage.goto(FE + '/admin/inventory');
    await buyerPage.waitForURL((u) => !u.pathname.startsWith('/admin'));
    await buyerPage.close();
  });

  await step('mobile: stock page', async () => {
    const m = await browser.newPage({ viewport: { width: 390, height: 844 } }); watch(m, 'mobile');
    await m.goto(FE + '/login');
    await m.getByLabel('Username').fill('admin');
    await m.getByLabel('Password', { exact: true }).fill((process.env.ADMIN_PASSWORD || 'ChangeMe-Local-123'));
    await m.getByRole('button', { name: 'Sign in' }).click();
    await m.waitForURL(/\/admin/);
    await m.goto(`${FE}/admin/products/${product.id}/stock`);
    await m.getByRole('heading', { name: productName }).waitFor();
    const overflow = await m.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
    assert(!overflow, 'page scrolls sideways');
    await shot(m, '10-mobile-stock');
  });

  log(errors.length ? 'CONSOLE ERRORS:\n' + errors.join('\n') : 'no console errors');
  log(failures ? `${failures} FAILED` : 'ALL PASSED');
  await browser.close();
  process.exit(failures ? 1 : 0);
})();
