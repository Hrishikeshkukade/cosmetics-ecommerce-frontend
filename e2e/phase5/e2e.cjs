// Phase 5 walkthrough: credit account, checkout with credit and with the test gateway, lifecycle,
// GST invoice, return request -> approve -> receive (restock) -> refund.
const { chromium } = require('playwright');
const FE = 'http://localhost:5173';
const API = 'http://localhost:8083/api';
const MAIL = 'http://localhost:8025/api/v1';
const assert = (c, m) => { if (!c) throw new Error(m); };
let failures = 0;
const ADMIN_PW = process.env.ADMIN_PASSWORD || 'ChangeMe-Local-123';

async function api(path, { method = 'GET', body, token } = {}) {
  const r = await fetch(API + path, { method, headers: { 'Content-Type': 'application/json', ...(token && { Authorization: 'Bearer ' + token }) }, body: body && JSON.stringify(body) });
  const t = await r.text();
  let data = null; try { data = t ? JSON.parse(t) : null; } catch { data = t; }
  return { status: r.status, data };
}

(async () => {
  const run = Date.now().toString().slice(-6);
  const buyer = 'p5buyer' + run;
  const pw = 'Buyer-Pass-123';
  const browser = await chromium.launch();
  const step = async (name, fn) => { try { await fn(); console.log('PASS', name); } catch (e) { failures++; console.log('FAIL', name, '-', e.message.split('\n')[0]); const pg = global.cur; if (pg) await pg.screenshot({ path: `${__dirname}/fail-${failures}.png` }).catch(() => {}); } };
  const shot = (p, n) => p.screenshot({ path: `${__dirname}/${n}.png` }).catch(() => {});

  await fetch(MAIL + '/messages', { method: 'DELETE' });
  const admin = (await api('/auth/login', { method: 'POST', body: { username: 'admin', password: ADMIN_PW } })).data;
  const A = admin.token;

  // Set-up through the API: approved buyer with a verified email, a product with 20 units.
  const reg = await api('/auth/register', { method: 'POST', body: { username: buyer, email: `${buyer}@example.com`, password: pw, firstName: 'Meera', lastName: 'Joshi', phoneNumber: '9876500000',
    business: { businessName: 'Meera Salon ' + run, businessType: 'SALON', address: 'FC Road, Pune', city: 'Pune', state: 'Maharashtra', pincode: '411004' } } });
  assert(reg.status === 201, 'register ' + reg.status);
  let mail;
  for (let i = 0; i < 20 && !mail; i++) {
    const mails = await (await fetch(MAIL + '/messages')).json();
    mail = mails.messages.find((m) => m.To.some((t) => t.Address === `${buyer}@example.com`) && /Confirm/.test(m.Subject));
    if (!mail) await new Promise((r) => setTimeout(r, 500));
  }
  assert(mail, 'no verification email');
  const full = await (await fetch(`${MAIL}/message/${mail.ID}`)).json();
  const token = decodeURIComponent((full.HTML.match(/token=([^"&]+)/) || [])[1]);
  assert((await api('/auth/verify-email', { method: 'POST', body: { token } })).status < 300, 'verify email');
  const biz = (await api(`/admin/businesses?q=${buyer}`, { token: A })).data.content[0].business;
  await api(`/admin/businesses/${biz.id}/start-review`, { method: 'POST', body: {}, token: A });
  assert((await api(`/admin/businesses/${biz.id}/approve`, { method: 'POST', body: {}, token: A })).status === 200, 'approve');

  const cat = (await api('/categories/active')).data[0], brand = (await api('/brands/active')).data[0];
  const prod = (await api('/admin/products', { method: 'POST', token: A, body: { name: 'P5 Serum ' + run, price: 1180, categoryId: cat.id, brandId: brand.id, gstPercent: 18, hsnCode: '3304' } })).data;
  assert(prod && prod.id, 'product');
  const exp = new Date(Date.now() + 800 * 864e5).toISOString().slice(0, 10);
  assert((await api(`/admin/inventory/products/${prod.id}/receipts`, { method: 'POST', token: A, body: { batchNumber: 'P5-' + run, expiryDate: exp, quantity: 20 } })).status < 300, 'receive stock');

  await step('admin gives the business a credit account (limit 10,000, 30 days)', async () => {
    const r = await api(`/admin/credit/${biz.id}`, { method: 'PUT', token: A, body: { creditLimit: 10000, paymentTermsDays: 30, enabled: true } });
    assert(r.status === 200, 'status ' + r.status);
  });

  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  page.setDefaultTimeout(10000); global.cur = page;
  page.on('response', async (r) => { if (r.request().method() === 'POST' && /\/api\/orders$/.test(r.url()) && r.status() >= 400) console.log('  order POST', r.status(), (await r.text()).slice(0, 300)); });
  const errors = []; page.on('pageerror', (e) => errors.push(e.message));
  const addToCart = async () => {
    await page.goto(`${FE}/products/${prod.id}`);
    await page.getByRole('button', { name: /Add to cart/i }).first().click();
    await page.getByText(/in your cart/).waitFor();
    await page.waitForTimeout(300);
  };

  await step('buyer signs in', async () => {
    await page.goto(FE + '/login');
    await page.getByLabel('Username').fill(buyer);
    await page.getByLabel('Password', { exact: true }).fill(pw);
    await page.getByRole('button', { name: 'Sign in' }).click();
    await page.waitForURL((u) => !u.pathname.startsWith('/login'));
  });

  let creditOrder;
  await step('checkout offers credit and places the order on credit', async () => {
    await addToCart();
    await page.goto(FE + '/checkout');
    await page.getByText('Pay later with your credit account').waitFor();
    await page.getByLabel(/Pay later with your credit account/).check();
    await shot(page, '01-checkout');
    await page.getByRole('button', { name: /Place order/ }).click();
   
    await page.waitForURL(/\/account\/orders\/\d+/);
    await page.getByText('On credit').waitFor();
    await page.getByText('Due by').waitFor();
    creditOrder = Number(page.url().match(/orders\/(\d+)/)[1]);
    await shot(page, '02-order-on-credit');
  });

  await step('credit page shows the outstanding amount', async () => {
    await page.goto(FE + '/account/credit');
    await page.getByText('Outstanding').waitFor();
    await page.getByText('Order charge').waitFor();
    await shot(page, '03-credit');
  });

  await step('online order: pay with the test gateway', async () => {
    await addToCart();
    await page.goto(FE + '/checkout');
    await page.getByLabel(/Pay online \(test gateway\)/).check();
    await page.getByRole('button', { name: /Place order/ }).click();
    await page.waitForURL(/\/account\/orders\/\d+/);
    await page.getByText('Payment pending (test gateway)').waitFor();
    await page.getByRole('button', { name: 'Simulate failure' }).click();
    await page.getByRole('button', { name: 'Try payment again' }).click();
    await page.getByRole('button', { name: 'Pay now (test)' }).click();
    await page.getByText('Paid', { exact: true }).waitFor();
    await shot(page, '04-paid-online');
  });

  await step('admin moves the credit order to delivered (packed, shipped, out for delivery) in the UI', async () => {
    const adm = await browser.newPage({ viewport: { width: 1280, height: 900 } });
    adm.setDefaultTimeout(10000);
    await adm.goto(FE + '/login');
    await adm.getByLabel('Username').fill('admin');
    await adm.getByLabel('Password', { exact: true }).fill(ADMIN_PW);
    await adm.getByRole('button', { name: 'Sign in' }).click();
    await adm.waitForURL(/\/admin/);
    await adm.goto(`${FE}/admin/orders/${creditOrder}`);
    for (const label of ['Confirm order', 'Start packing', 'Mark packed', 'Mark shipped', 'Out for delivery', 'Mark delivered']) {
      await adm.getByRole('button', { name: label }).click();
      await adm.waitForTimeout(500);
    }
    await adm.getByText('History').waitFor();
    await shot(adm, '05-admin-order-delivered');
    global.adm = adm;
  });

  await step('the GST invoice downloads as a PDF', async () => {
    const t = (await api('/auth/login', { method: 'POST', body: { username: buyer, password: pw } })).data.token;
    const r = await fetch(`${API}/orders/${creditOrder}/invoice`, { headers: { Authorization: 'Bearer ' + t } });
    assert(r.status === 200 && /pdf/.test(r.headers.get('content-type')), 'invoice ' + r.status);
    assert(Buffer.from(await r.arrayBuffer()).subarray(0, 4).toString() === '%PDF', 'not a PDF');
  });

  let returnId;
  await step('buyer requests a return from the delivered order', async () => {
    await page.goto(`${FE}/account/orders/${creditOrder}`);
    await page.getByRole('button', { name: 'Return items' }).click();
    await page.getByLabel(/Units of P5 Serum .* to return/).fill('1');
    await page.getByRole('button', { name: 'Request return' }).click();
    await page.waitForURL(/\/account\/returns\/\d+/);
    returnId = Number(page.url().match(/returns\/(\d+)/)[1]);
    await shot(page, '06-return-requested');
  });

  await step('admin approves, receives (restock) and refunds the return', async () => {
    const adm = global.adm; global.cur = adm; adm.setDefaultTimeout(8000);
    await adm.goto(`${FE}/admin/returns/${returnId}`);
    await adm.getByRole('button', { name: 'Approve' }).click();
    await adm.getByRole('button', { name: 'Confirm' }).click();
    await adm.getByRole('button', { name: 'Goods received' }).click();
    await adm.getByLabel('Restock').check();
    await adm.getByLabel(/Expiry date for/).fill(exp);
    await adm.getByRole('button', { name: 'Save' }).click();
    await adm.getByRole('button', { name: 'Issue refund' }).click();
    await adm.getByRole('button', { name: 'Refund', exact: true }).click();
    await adm.getByText(/Refunded ₹/).first().waitFor();
    await shot(adm, '07-return-refunded');
  });

  await step('the refund lowered what the business owes and stock went back up', async () => {
    const t = (await api('/auth/login', { method: 'POST', body: { username: buyer, password: pw } })).data.token;
    const c = (await api('/credit/my', { token: t })).data;
    assert(c.summary.outstanding === 0 || c.summary.outstanding === 0.0, 'outstanding ' + c.summary.outstanding);
    const ledger = c.transactions.content.map((x) => x.type);
    assert(ledger.includes('REFUND'), 'no REFUND entry: ' + ledger);
    const stock = (await api(`/products/${prod.id}`)).data.stockQuantity;
    assert(stock === 19, 'expected 19 units (20 - 1 credit - 1 online + 1 restocked = 19), got ' + stock);
  });

  await step('admin credit pages load', async () => {
    const adm = global.adm;
    await adm.goto(FE + '/admin/credit');
    await adm.getByText('Meera Salon ' + run).waitFor();
    await adm.goto(`${FE}/admin/credit/${biz.id}`);
    await adm.getByRole('button', { name: 'Record payment' }).waitFor();
    await shot(adm, '08-admin-credit');
  });

  console.log(errors.length ? 'page errors: ' + errors.join(' | ') : 'no page errors');
  await browser.close();
  console.log(failures ? `${failures} step(s) FAILED` : 'ALL PASSED');
  process.exit(failures ? 1 : 0);
})();
