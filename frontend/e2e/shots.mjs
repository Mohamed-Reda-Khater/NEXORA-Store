// Captures screenshots of the main pages against a running API + static server.
//   node e2e/shots.mjs [outDir]
//   PAGES=home,shop node e2e/shots.mjs [outDir]   # only some pages
import puppeteer from 'puppeteer-core';
import fs from 'node:fs';

const OUT = process.argv[2] || 'docs/screenshots';
const BASE = process.env.BASE_URL || 'http://localhost:4200';
const API = process.env.API_URL || 'http://127.0.0.1:4000';
const ONLY = (process.env.PAGES || '').split(',').filter(Boolean);
const pages = [
  ['home', '/', null],
  ['shop', '/products', null],
  ['product', '/products/aria-over-ear-headphones', null],
  ['cart', '/cart', 'customer'],
  ['checkout', '/checkout', 'customer'],
  ['orders', '/orders', 'customer'],
  ['account', '/account', 'customer'],
  ['wishlist', '/wishlist', 'customer'],
  ['about', '/about', null],
  ['contact', '/contact', null],
  ['not-found', '/nope', null],
  ['legal', '/legal/privacy', null],
  ['login', '/login', null],
  ['admin-overview', '/admin/overview', 'admin'],
  ['admin-products', '/admin/products', 'admin'],
  ['admin-orders', '/admin/orders', 'admin'],
  ['admin-categories', '/admin/categories', 'admin'],
  ['admin-customers', '/admin/customers', 'admin'],
].filter(([name]) => !ONLY.length || ONLY.includes(name));

const ACCOUNTS = {
  admin: [process.env.E2E_ADMIN_EMAIL || 'admin@example.com', process.env.E2E_ADMIN_PASSWORD || 'ChangeMe123!'],
  customer: ['sara@example.com', 'Customer123!'],
};

fs.mkdirSync(OUT, { recursive: true });
const browser = await puppeteer.launch({
  executablePath: '/usr/bin/google-chrome',
  headless: 'new',
  args: ['--no-sandbox', '--disable-dev-shm-usage', '--window-size=1440,1000'],
  defaultViewport: { width: 1440, height: 1000, deviceScaleFactor: 1 },
});
const page = await browser.newPage();

async function session(who) {
  const res = await fetch(API + '/api/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: ACCOUNTS[who][0], password: ACCOUNTS[who][1] }),
  });
  const data = await res.json();
  if (!data.token) throw new Error('login failed: ' + JSON.stringify(data).slice(0, 120));
  await page.goto(BASE + '/', { waitUntil: 'domcontentloaded' });
  await page.evaluate((t, u) => {
    localStorage.setItem('nexora.token', t);
    localStorage.setItem('nexora.user', JSON.stringify(u));
  }, data.token, data.user);
  return data.token;
}

async function seedCart(token) {
  const list = await fetch(API + '/api/products?limit=3').then((r) => r.json());
  for (const product of (list.items || []).slice(0, 2)) {
    await fetch(API + '/api/cart/items', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token },
      body: JSON.stringify({ productId: product._id, quantity: 1 }),
    });
  }
}

// Navigate, then prove we actually landed on the requested page: a route guard
// that bounces us back to the storefront would otherwise be captured as a
// "home page with a toast" screenshot.
async function open(name, path, who) {
  let token = null;
  if (who) token = await session(who);
  else {
    // A signed-in session from an earlier page would bounce guest-only pages
    // (such as /login) back to the storefront, so start those signed out.
    await page.goto(BASE + '/', { waitUntil: 'domcontentloaded' });
    await page.evaluate(() => localStorage.clear());
  }
  if (who === 'customer' && (path === '/cart' || path === '/checkout')) await seedCart(token);

  for (let attempt = 1; attempt <= 3; attempt++) {
    await page.goto(BASE + path, { waitUntil: 'networkidle2' });
    await new Promise((r) => setTimeout(r, 900));
    const landed = await page.evaluate(() => location.pathname);
    if (landed.startsWith(path)) return;
    console.warn(`  ${name}: bounced to ${landed} (attempt ${attempt}), re-authenticating`);
  }
  throw new Error(`${name}: never reached ${path}`);
}

for (const [name, path, who] of pages) {
  await open(name, path, who);
  await page.screenshot({ path: `${OUT}/${name}.png` });
  await page.screenshot({ path: `${OUT}/${name}-full.png`, fullPage: true });
  console.log('captured', name, 'at', path);
}
await browser.close();
