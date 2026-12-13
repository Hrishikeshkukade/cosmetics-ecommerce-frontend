// Phase 10 walkthrough: customer + admin dashboards, search suggestions, axe accessibility audit at 360px and desktop.
// Needs `axe-core` resolvable (npm i axe-core in a scratch dir and set AXE_PATH, default /tmp/axe/node_modules/axe-core/axe.min.js).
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
  const buyer = 'p10buyer' + run, pw = 'Buyer-Pass-123';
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
  const prod = (await api('/admin/products', { method: 'POST', token: A, body: { name: 'P10 Serum ' + run, price: 500, categoryId: cat.id, brandId: brand.id } })).data;
  const exp = new Date(Date.now() + 700 * 864e5).toISOString().slice(0, 10);
  await api(`/admin/inventory/products/${prod.id}/receipts`, { method: 'POST', token: A, body: { batchNumber: 'P10-' + run, expiryDate: exp, quantity: 10 } });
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

  await api('/orders', { method: 'POST', token: B, body: { items: [{ productId: prod.id, quantity: 2 }], paymentMethod: 'CASH_ON_DELIVERY', customerName: 'Nisha Rao', customerPhone: '9876500001', shippingAddress: 'MG Road, Pune', shippingCity: 'Pune', shippingState: 'Maharashtra', shippingZipCode: '411001', shippingCountry: 'India' } });

  await step('customer dashboard shows this business only, with a reorder button', async () => {
    await page.goto(FE + '/account/dashboard');
    await page.getByText('Spent this month').waitFor();
    await page.getByText('Open orders').first().waitFor();
    await page.getByText(prod.name).first().waitFor();
    await page.getByRole('button', { name: 'Add to cart' }).first().click();
    await page.getByRole('link', { name: /Cart, \d+ products/ }).waitFor();
    await shot(page, '01-customer-dashboard');
  });

  await step('search suggests products and opens one with the keyboard', async () => {
    await page.goto(FE + '/');
    const box = page.getByRole('combobox', { name: 'Search products' }).first();
    await box.fill('P10 Ser');
    await page.getByRole('option').first().waitFor();
    await box.press('ArrowDown');
    await box.press('Enter');
    await page.waitForURL(/\/products\/\d+/);
  });

  const fs = require('fs');
  const axeSrc = fs.readFileSync(process.env.AXE_PATH || '/tmp/axe/node_modules/axe-core/axe.min.js', 'utf8');
  const audit = async (p, path, label) => {
    await p.goto(FE + path); await p.waitForLoadState('networkidle'); await p.waitForTimeout(600);
    await p.evaluate(axeSrc);
    const res = await p.evaluate(() => axe.run(document, { runOnly: ['wcag2a', 'wcag2aa'] }));
    const bad = res.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
    const overflow = await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    const msg = [];
    if (bad.length) msg.push(bad.map((v) => `${v.id}(${v.nodes.length}): ${v.nodes[0].target.join(' ')}`).join(' | '));
    if (overflow > 1) msg.push('horizontal overflow ' + overflow + 'px');
    if (msg.length) throw new Error(`${label} ${path}: ` + msg.join(' ; '));
  };
  const customerPages = ['/', '/products', '/products/' + prod.id, '/cart', '/account/dashboard', '/account/orders', '/account/credit', '/account/assistant', '/account/business'];
  for (const [w, h, label] of [[360, 740, 'mobile'], [1280, 900, 'desktop']]) {
    await page.setViewportSize({ width: w, height: h });
    for (const path of customerPages) await step(`a11y ${label} ${path}`, () => audit(page, path, label));
  }

  // admin
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.evaluate(() => { localStorage.clear(); sessionStorage.clear(); });
  await page.context().clearCookies();
  await page.goto(FE + '/login');
  await page.getByLabel('Username').fill('admin');
  await page.getByLabel('Password', { exact: true }).fill(ADMIN_PW);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await page.waitForURL((u) => !u.pathname.startsWith('/login'));
  await step('admin dashboard shows growth charts, top lists', async () => {
    await page.goto(FE + '/admin');
    await page.getByText('Orders per day').waitFor();
    await page.getByText('New businesses per month').waitFor();
    await page.getByText('Top products').waitFor();
    await page.getByRole('img', { name: /Orders per day/ }).waitFor();
    await shot(page, '02-admin-dashboard');
  });
  for (const [w, h, label] of [[360, 740, 'mobile'], [1280, 900, 'desktop']]) {
    await page.setViewportSize({ width: w, height: h });
    for (const path of ['/admin', '/admin/orders', '/admin/products', '/admin/analytics', '/admin/businesses']) await step(`a11y admin ${label} ${path}`, () => audit(page, path, label));
  }

  await browser.close();
  console.log(failures ? `\n${failures} FAILED` : '\nALL PASSED');
  process.exit(failures ? 1 : 0);
})();
