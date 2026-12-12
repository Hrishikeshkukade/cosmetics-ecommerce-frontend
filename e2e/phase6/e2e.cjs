// Phase 6 walkthrough: bell with unread count, messages for orders and returns, mark as read, admin bell, email log.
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
  const buyer = 'p6buyer' + run, pw = 'Buyer-Pass-123';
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
  const prod = (await api('/admin/products', { method: 'POST', token: A, body: { name: 'P6 Mask ' + run, price: 500, categoryId: cat.id, brandId: brand.id } })).data;
  const exp = new Date(Date.now() + 700 * 864e5).toISOString().slice(0, 10);
  await api(`/admin/inventory/products/${prod.id}/receipts`, { method: 'POST', token: A, body: { batchNumber: 'P6-' + run, expiryDate: exp, quantity: 10 } });
  const B = (await api('/auth/login', { method: 'POST', body: { username: buyer, password: pw } })).data.token;

  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  page.setDefaultTimeout(10000); global.cur = page;
  await page.goto(FE + '/login');
  await page.getByLabel('Username').fill(buyer);
  await page.getByLabel('Password', { exact: true }).fill(pw);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await page.waitForURL((u) => !u.pathname.startsWith('/login'));

  let orderId;
  await step('placing an order shows an unread count on the bell', async () => {
    const o = await api('/orders', { method: 'POST', token: B, body: { items: [{ productId: prod.id, quantity: 2 }], paymentMethod: 'CASH_ON_DELIVERY', customerName: 'Nisha Rao', customerPhone: '9876500001', shippingAddress: 'MG Road, Pune', shippingCity: 'Pune', shippingState: 'Maharashtra', shippingZipCode: '411001', shippingCountry: 'India' } });
    assert(o.status === 201, 'order ' + o.status);
    orderId = o.data.id;
    await until(async () => (await api('/notifications/unread-count', { token: B })).data.unread >= 1);
    await page.goto(FE + '/');
    await page.getByRole('button', { name: /Notifications, [1-9]/ }).waitFor();
  });

  await step('the bell lists the order message; clicking opens the order and marks it read', async () => {
    await page.getByRole('button', { name: /Notifications/ }).click();
    await page.getByText('Order placed').waitFor();
    await shot(page, '01-bell');
    await page.getByRole('menuitem', { name: /Order placed/ }).click();
    await page.waitForURL(new RegExp(`/account/orders/${orderId}`));
    await until(async () => (await api('/notifications', { token: B })).data.notifications.content.find((n) => n.title === 'Order placed')?.read === true);
  });

  await step('shipping updates arrive in plain words, with an email logged', async () => {
    for (const s of ['CONFIRMED', 'PROCESSING']) await api(`/admin/orders/${orderId}/status`, { method: 'PUT', token: A, body: { status: s } });
    await until(async () => (await api('/notifications', { token: B })).data.notifications.content.some((n) => /Being packed/.test(n.message)));
    const log = (await api('/admin/email-log?status=SENT', { token: A })).data.content;
    assert(log.some((e) => e.recipient === `${buyer}@example.com` && /Order update/.test(e.subject)), 'no logged order-update email');
  });

  await step('mark all as read clears the count', async () => {
    await page.goto(FE + '/account/orders');
    await page.getByRole('button', { name: /Notifications, [1-9]/ }).click();
    await page.getByRole('button', { name: 'Mark all as read' }).click();
    await until(async () => (await api('/notifications/unread-count', { token: B })).data.unread === 0);
  });

  const adm = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  adm.setDefaultTimeout(10000);
  await step('admin bell shows the new order and the email log page lists emails', async () => {
    global.cur = adm;
    await adm.goto(FE + '/login');
    await adm.getByLabel('Username').fill('admin');
    await adm.getByLabel('Password', { exact: true }).fill(ADMIN_PW);
    await adm.getByRole('button', { name: 'Sign in' }).click();
    await adm.waitForURL(/\/admin/);
    await adm.getByRole('button', { name: /Notifications/ }).click();
    await adm.getByText(/New order/).first().waitFor();
    await shot(adm, '02-admin-bell');
    await adm.goto(FE + '/admin/email-log');
    await adm.getByText(/Order confirmation/).first().waitFor();
    await shot(adm, '03-email-log');
  });

  await browser.close();
  console.log(failures ? `${failures} step(s) FAILED` : 'ALL PASSED');
  process.exit(failures ? 1 : 0);
})();
