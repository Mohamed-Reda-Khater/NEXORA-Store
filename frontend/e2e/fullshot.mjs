// Full-page screenshot of one route, for design review while iterating.
//   node e2e/fullshot.mjs <path> <outFile> [width] [loginAs]
// loginAs: admin | customer (uses the demo accounts from shots.mjs)
import puppeteer from 'puppeteer-core';

const [, , route = '/', out = '/tmp/full.png', widthArg = '1440', who = ''] = process.argv;
const BASE = process.env.BASE_URL || 'http://localhost:4200';
const API = process.env.API_URL || 'http://127.0.0.1:4000';
const ACCOUNTS = {
  admin: ['admin@nexora.store', 'Admin123!'],
  customer: ['sara@example.com', 'Customer123!'],
};

const browser = await puppeteer.launch({
  executablePath: '/usr/bin/google-chrome',
  headless: 'new',
  args: ['--no-sandbox', '--disable-dev-shm-usage', '--window-size=1440,1000'],
  defaultViewport: { width: Number(widthArg), height: 1000, deviceScaleFactor: 1 },
});
const page = await browser.newPage();
const errors = [];
page.on('console', (m) => {
  if (m.type() === 'error') errors.push(m.text());
});
page.on('pageerror', (e) => errors.push(String(e)));

if (who && ACCOUNTS[who]) {
  const [email, password] = ACCOUNTS[who];
  const res = await fetch(`${API}/api/auth/login`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  const body = await res.json();
  await page.goto(`${BASE}/`, { waitUntil: 'networkidle2' });
  if (who === 'customer') {
    const list = await fetch(`${API}/api/products?limit=2`).then((r) => r.json());
    for (const product of (list.items || [])) {
      await fetch(`${API}/api/wishlist/${product._id}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + body.token },
      });
      await fetch(`${API}/api/cart/items`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + body.token },
        body: JSON.stringify({ productId: product._id, quantity: 1 }),
      });
    }
  }
  await page.evaluate((payload) => {
    localStorage.setItem('nexora.token', payload.token);
    localStorage.setItem('nexora.user', JSON.stringify(payload.user));
  }, body);
}

await page.goto(`${BASE}${route}`, { waitUntil: 'networkidle2' });
await new Promise((r) => setTimeout(r, 800));
// scroll through the page so lazy images load before the full-page capture
await page.evaluate(async () => {
  const step = window.innerHeight;
  for (let y = 0; y < document.body.scrollHeight; y += step) {
    window.scrollTo(0, y);
    await new Promise((r) => setTimeout(r, 120));
  }
  window.scrollTo(0, 0);
});
await new Promise((r) => setTimeout(r, 600));
await page.screenshot({ path: out, fullPage: true });
console.log('saved', out, 'errors:', errors.length ? errors.slice(0, 5) : 'none');
await browser.close();
