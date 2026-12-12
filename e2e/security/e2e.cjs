// Security walkthrough: in-memory token, HttpOnly refresh cookie, silent restore, logout, lockout,
// email verification gate, audit log page.
const { chromium } = require('playwright');
const FE = 'http://localhost:5173';
const API = 'http://localhost:8083/api';
const MAIL = 'http://localhost:8025/api/v1';
const log = (...a) => console.log(...a);
const assert = (c, m) => { if (!c) throw new Error(m); };
let failures = 0;

async function api(path, { method = 'GET', body, token } = {}) {
  const r = await fetch(API + path, { method, headers: { 'Content-Type': 'application/json', ...(token && { Authorization: 'Bearer ' + token }) }, body: body && JSON.stringify(body) });
  const t = await r.text();
  let data = null; try { data = t ? JSON.parse(t) : null; } catch { data = t; }
  return { status: r.status, data };
}

(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext();
  const page = await ctx.newPage();
  page.setDefaultTimeout(8000);
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const step = async (name, fn) => { try { await fn(); log('PASS', name); } catch (e) { failures++; log('FAIL', name, '-', e.message.split('\n')[0]); await page.screenshot({ path: `${__dirname}/fail-${failures}.png` }).catch(() => {}); } };

  const run = Date.now().toString();
  const user = `sec${run.slice(-6)}`;
  const email = `${user}@example.com`;
  const pw = 'Sup3r-Secret-Pass!';
  const gstin = `27ABCDE${run.slice(-4)}F1Z5`;
  await fetch(MAIL + '/messages', { method: 'DELETE' });

  const admin = await api('/auth/login', { method: 'POST', body: { username: 'admin', password: process.env.ADMIN_PASSWORD || 'ChangeMe-Local-123' } });
  assert(admin.status === 200, 'admin login ' + admin.status);

  const reg = await api('/auth/register', { method: 'POST', body: { username: user, email, password: pw, firstName: 'Sec', lastName: 'Tester', phoneNumber: '9876543210',
    business: { businessName: 'Sec Salon ' + run.slice(-4), businessType: 'SALON', gstin, address: '1 Test Road', city: 'Pune', state: 'Maharashtra', pincode: '411001' } } });
  assert(reg.status === 201, 'register ' + reg.status + JSON.stringify(reg.data));

  await step('signing in keeps the token out of browser storage and sets an HttpOnly cookie', async () => {
    await page.goto(FE + '/login');
    await page.getByLabel('Username').fill(user);
    await page.getByLabel('Password', { exact: true }).fill(pw);
    await page.getByRole('button', { name: 'Sign in' }).click();
    await page.waitForURL((u) => !u.pathname.startsWith('/login'));
    const stored = await page.evaluate(() => JSON.stringify({ ...localStorage }) + JSON.stringify({ ...sessionStorage }));
    assert(!/eyJ/.test(stored) && !stored.includes('"token"'), 'a token was found in storage: ' + stored.slice(0, 120));
    const cookie = (await ctx.cookies()).find((c) => c.name === 'ssd_refresh');
    assert(cookie, 'no refresh cookie');
    assert(cookie.httpOnly, 'cookie is not HttpOnly');
    assert(!(await page.evaluate(() => document.cookie)).includes('ssd_refresh'), 'script can read the cookie');
  });

  await step('a page reload restores the sign-in silently', async () => {
    await page.goto(FE + '/account');
    await page.waitForSelector('text=Profile', { timeout: 8000 });
    assert(!page.url().includes('/login'), 'sent to login after reload: ' + page.url());
  });

  await step('the email reminder shows, and the verification email arrived', async () => {
    await page.goto(FE + '/');
    await page.waitForSelector('text=Confirm your email');
    const list = await (await fetch(MAIL + '/messages')).json();
    const mail = list.messages.find((m) => m.Subject === 'Confirm your email address' && m.To.some((t) => t.Address === email));
    assert(mail, 'no verification email');
  });

  await step('admin cannot approve before the email is confirmed', async () => {
    const queue = await api('/admin/businesses?status=PENDING&q=Sec%20Salon%20'+run.slice(-4)+'', { token: admin.data.token });
    const id = queue.data.content[0].business.id;
    const r = await api(`/admin/businesses/${id}/approve`, { method: 'POST', token: admin.data.token, body: {} });
    assert(r.status === 409 && r.data.error === 'EMAIL_NOT_VERIFIED', 'expected 409 got ' + r.status);
  });

  await step('opening the emailed link confirms the address and the reminder goes away', async () => {
    const list = await (await fetch(MAIL + '/messages')).json();
    const mail = list.messages.find((m) => m.Subject === 'Confirm your email address' && m.To.some((t) => t.Address === email));
    const full = await (await fetch(`${MAIL}/message/${mail.ID}`)).json();
    const link = (full.HTML.match(/href="([^"]*verify-email[^"]*)"/) || [])[1].replace(/&amp;/g, '&');
    await page.goto(link);
    await page.waitForSelector('text=email address is confirmed');
    await page.goto(FE + '/');
    await page.waitForTimeout(1500);
    assert((await page.locator('text=Confirm your email').count()) === 0, 'reminder still shown');
  });

  await step('signing out ends the sign-in on the server too', async () => {
    const before = (await ctx.cookies()).find((c) => c.name === 'ssd_refresh').value;
    await page.getByRole('button', { name: /account|menu/i }).first().click().catch(() => {});
    await page.getByRole('menuitem', { name: /Sign out/ }).click();
    await page.waitForTimeout(800);
    const r = await fetch(API + '/auth/refresh', { method: 'POST', headers: { Cookie: 'ssd_refresh=' + before, 'X-Requested-With': 'ssd-web', Origin: FE } });
    assert(r.status === 401, 'old cookie still works: ' + r.status);
    await page.goto(FE + '/account');
    await page.waitForURL(/\/login/);
  });

  await step('five wrong passwords lock the account with a clear message', async () => {
    await page.goto(FE + '/login');
    for (let i = 0; i < 5; i++) {
      await page.getByLabel('Username').fill(user);
      await page.getByLabel('Password', { exact: true }).fill('wrong-password-' + i);
      await page.getByRole('button', { name: 'Sign in' }).click();
      await page.waitForTimeout(500);
    }
    await page.getByLabel('Password', { exact: true }).fill(pw);
    await page.getByRole('button', { name: 'Sign in' }).click();
    await page.waitForSelector('text=Too many failed sign-in attempts');
  });

  await step('the admin audit page shows the lock-out and filters work', async () => {
    const apage = await ctx.newPage();
    apage.setDefaultTimeout(8000);
    await apage.goto(FE + '/login');
    await apage.getByLabel('Username').fill('admin');
    await apage.getByLabel('Password', { exact: true }).fill(process.env.ADMIN_PASSWORD || 'ChangeMe-Local-123');
    await apage.getByRole('button', { name: 'Sign in' }).click();
    await apage.waitForURL(/\/admin/);
    await apage.goto(FE + '/admin/audit');
    await apage.waitForSelector('tbody >> text=ACCOUNT_LOCKED');
    await apage.selectOption('select', 'ACCOUNT_LOCKED');
    await apage.waitForTimeout(800);
    assert((await apage.locator('tbody tr').count()) >= 1, 'no rows');
    assert((await apage.locator('tbody >> text=LOGIN_FAILED').count()) === 0, 'filter did not apply');
    await apage.screenshot({ path: `${__dirname}/audit.png`, fullPage: true });
    await apage.close();
  });

  assert(errors.length === 0, 'page errors: ' + errors.join('; '));
  await browser.close();
  log(failures ? `${failures} FAILED` : 'ALL PASSED');
  process.exit(failures ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
