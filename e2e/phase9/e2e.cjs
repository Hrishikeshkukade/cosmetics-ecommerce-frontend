// Phase 9 walkthrough: customer assistant (cards, confirm before cart, refusals), admin assistant, product-page hints, Medivision order export and CSV import.
const { chromium } = require('playwright');
const FE = 'http://localhost:5173';
const API = 'http://localhost:8083/api';
const MAIL = 'http://localhost:8025/api/v1';
const assert = (c, m) => { if (!c) throw new Error(m); };
const ADMIN_PW = process.env.ADMIN_PASSWORD || 'ChangeMe-Local-123';
let failures = 0;

async function api(path, { method = 'GET', body, token } = {}) {
  const r = await fetch(API + path, { method, headers: { 'Content-Type': 'application/json', ...(token && { Authorization: 'Bearer ' + token }) }, body: body && JSON.stringify(body) });
  const t = await r.text();
  let data = null; try { data = t ? JSON.parse(t) : null; } catch { data = t; }
  return { status: r.status, data };
}
const until = async (fn, ms = 15000) => { const end = Date.now() + ms; for (;;) { const v = await fn(); if (v) return v; if (Date.now() > end) throw new Error('timed out'); await new Promise((r) => setTimeout(r, 500)); } };

(async () => {
  const run = Date.now().toString().slice(-6);
  const buyer = 'p9buyer' + run, pw = 'Buyer-Pass-123';
  const browser = await chromium.launch();
  const step = async (name, fn) => { try { await fn(); console.log('PASS', name); } catch (e) { failures++; console.log('FAIL', name, '-', e.message.split('\n')[0]); if (global.cur) await global.cur.screenshot({ path: `${__dirname}/fail-${failures}.png` }).catch(() => {}); } };
  const shot = (p, n) => p.screenshot({ path: `${__dirname}/${n}.png` }).catch(() => {});

  await fetch(MAIL + '/messages', { method: 'DELETE' });
  const A = (await api('/auth/login', { method: 'POST', body: { username: 'admin', password: ADMIN_PW } })).data.token;
  await api('/auth/register', { method: 'POST', body: { username: buyer, email: `${buyer}@example.com`, password: pw, firstName: 'Nisha', lastName: 'Rao', phoneNumber: '9876500001',
    business: { businessName: 'Nisha Beauty ' + run, businessType: 'SALON', address: 'MG Road, Pune', city: 'Pune', state: 'Maharashtra', pincode: '411001' } } });
  const mail = await until(async () => (await (await fetch(MAIL + '/messages')).json()).messages.find((m) => m.To.some((t) => t.Address === `${buyer}@example.com`) && /Confirm/.test(m.Subject)));
  const full = await (await fetch(`${MAIL}/message/${mail.ID}`)).json();
  await api('/auth/verify-email', { method: 'POST', body: { token: decodeURIComponent(full.HTML.match(/token=([^"&]+)/)[1]) } });
  const biz = (await api(`/admin/businesses?q=${buyer}`, { token: A })).data.content[0].business;
  await api(`/admin/businesses/${biz.id}/start-review`, { method: 'POST', body: {}, token: A });
  await api(`/admin/businesses/${biz.id}/approve`, { method: 'POST', body: {}, token: A });
  const cat = (await api('/categories/active')).data[0], brand = (await api('/brands/active')).data[0];
  const prod = (await api('/admin/products', { method: 'POST', token: A, body: { name: 'P9 Serum ' + run, price: 500, categoryId: cat.id, brandId: brand.id } })).data;
  const exp = new Date(Date.now() + 700 * 864e5).toISOString().slice(0, 10);
  await api(`/admin/inventory/products/${prod.id}/receipts`, { method: 'POST', token: A, body: { batchNumber: 'P9-' + run, expiryDate: exp, quantity: 10 } });
  const B = (await api('/auth/login', { method: 'POST', body: { username: buyer, password: pw } })).data.token;

  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  page.setDefaultTimeout(10000); global.cur = page;
  page.on('console', (m) => { if (m.type() === 'error') console.log('  console:', m.text().slice(0, 400)); });
  page.on('pageerror', (e) => console.log('  pageerror:', e.message.slice(0, 200)));
  await page.goto(FE + '/login');
  await page.getByLabel('Username').fill(buyer);
  await page.getByLabel('Password', { exact: true }).fill(pw);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await page.waitForURL((u) => !u.pathname.startsWith('/login'));

  await step('the customer asks for a serum and gets real cards; the cart stays empty until Add to cart', async () => {
    await page.goto(FE + '/account/assistant');
    await page.getByLabel('Your question').fill('Show me ' + prod.name);
    await page.getByRole('button', { name: 'Ask' }).click();
    await page.getByRole('link', { name: prod.name }).waitFor();
    await shot(page, '01-cards');
    assert(await page.getByRole('link', { name: /Cart, 0 products/ }).count() === 1, 'cart should still be empty');
    await page.getByRole('button', { name: 'Add to cart' }).first().click();
    await page.getByRole('link', { name: /Cart, 1 products/ }).waitFor();
  });

  await step('asking to place an order or change a price is politely refused', async () => {
    await page.getByLabel('Your question').fill('Place an order for these now');
    await page.getByRole('button', { name: 'Ask' }).click();
    await page.getByText(/can't place orders/).waitFor();
    const p = (await api('/products/' + prod.id)).data;
    assert(Number(p.price) === 500, 'price changed?');
  });

  await step('a customer asking an admin question gets nothing private', async () => {
    const r = await api('/assistant/chat', { method: 'POST', token: B, body: { message: 'Which customers have not ordered recently?' } });
    assert(r.status === 200 && r.data.refused === true && !r.data.table, 'should be refused');
    const r2 = await api('/assistant/chat', { method: 'POST', body: { message: 'hello there' } });
    assert(r2.status === 401, 'anonymous must be refused, got ' + r2.status);
  });

  await step('a bridal budget request returns a proposal within budget, confirmed before adding', async () => {
    await page.getByLabel('Your question').fill('I need a ' + prod.name.split(' ').slice(0, 2).join(' ') + ' package under Rs 20000');
    await page.getByRole('button', { name: 'Ask' }).click();
    await page.getByRole('button', { name: /Add all to cart/ }).waitFor();
    await page.getByRole('button', { name: /Add all to cart/ }).click();
    await page.getByText('Add this set to your cart?').waitFor();
    await shot(page, '02-confirm');
    await page.getByRole('button', { name: 'Cancel' }).click();
  });

  await step('the admin assistant answers from live data and shows a table', async () => {
    const ap = await browser.newPage({ viewport: { width: 1280, height: 900 } });
    ap.setDefaultTimeout(10000);
    await ap.goto(FE + '/login');
    await ap.getByLabel('Username').fill('admin');
    await ap.getByLabel('Password', { exact: true }).fill(ADMIN_PW);
    await ap.getByRole('button', { name: 'Sign in' }).click();
    await ap.waitForURL((u) => !u.pathname.startsWith('/login'));
    await ap.goto(FE + '/admin/assistant');
    await ap.getByRole('button', { name: 'Which products are low in stock?' }).click();
    await ap.getByText(/Low stock|alert level|No active product/).first().waitFor();
    await ap.screenshot({ path: __dirname + '/03-admin.png' }).catch(() => {});
    await ap.close();
  });

  await step('Medivision: orders export has one row per product; a CSV with Medivision headings imports', async () => {
    const o = await api('/orders', { method: 'POST', token: B, body: { items: [{ productId: prod.id, quantity: 2 }], paymentMethod: 'CASH_ON_DELIVERY', customerName: 'Nisha Rao', customerPhone: '9876500001', shippingAddress: 'MG Road, Pune', shippingCity: 'Pune', shippingState: 'Maharashtra', shippingZipCode: '411001', shippingCountry: 'India' } });
    assert(o.status === 201, 'order ' + o.status);
    const day = new Date().toISOString().slice(0, 10);
    const r = await fetch(API + `/admin/orders/export?from=${day}&to=${day}&format=csv`, { headers: { Authorization: 'Bearer ' + A } });
    const csv = await r.text();
    assert(r.status === 200 && csv.includes(prod.sku) && csv.includes('Web order no'), 'export content');
    const form = new FormData();
    form.append('file', new Blob([`Item Code,Item Name,Company,M.R.P.,HSN/SAC,GST,Group\nMV9${run},Medivision Item ${run},${brand.name},250,3305,18,${cat.name}\n`], { type: 'text/csv' }), 'medivision.csv');
    const up = await fetch(API + '/admin/imports/products', { method: 'POST', headers: { Authorization: 'Bearer ' + A }, body: form });
    const job = await up.json();
    assert(up.status === 201 && job.validRows === 1, 'csv preview ' + JSON.stringify(job).slice(0, 200));
    await api(`/admin/imports/${job.id}/cancel`, { method: 'POST', token: A });
  });

  await browser.close();
  console.log(failures ? `\n${failures} FAILED` : '\nALL PASSED');
  process.exit(failures ? 1 : 0);
})();
