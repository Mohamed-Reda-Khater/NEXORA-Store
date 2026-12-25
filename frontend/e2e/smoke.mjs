/**
 * End-to-end smoke test for the storefront and admin dashboard.
 *
 * Drives a real Chrome against the built app and the running API:
 *   npm run build
 *   npm run serve:dist                                  (terminal 1)
 *   node ../backend/src/server.js                       (terminal 2, MongoDB + seeded data)
 *   node e2e/smoke.mjs
 *
 * Env: BASE_URL, CHROME_PATH, SHOTS_DIR, UPLOAD_FILE.
 */
import puppeteer from 'puppeteer-core';
import { mkdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';

const BASE_URL = process.env.BASE_URL ?? 'http://localhost:4200';
const CHROME = process.env.CHROME_PATH ?? '/usr/bin/google-chrome';
const SHOTS = process.env.SHOTS_DIR ?? 'e2e/screenshots';
const stamp = Date.now();
const customer = { name: 'Mona Farid', email: `mona.${stamp}@example.com`, password: 'Customer123!' };

let passed = 0;
const failures = [];

// The suite can run as a whole (default) or one group at a time with
// ONLY=storefront,accounts,admin (comma-separated). Splitting keeps a single headless Chrome
// session short enough to stay inside the sandbox's memory and time limits.
const ONLY = process.env.ONLY || '';
// The API prints mail in console mode; MAIL_LOG points at that output so the
// suite can read the confirmation code and the reset link it just sent.
const MAIL_LOG = process.env.MAIL_LOG || '';
let group = 'storefront';

let activePage = null;

async function step(name, fn) {
  if (ONLY && !ONLY.split(',').includes(group)) return;
  try {
    await fn();
    passed += 1;
    console.log(`  PASS  ${name}`);
  } catch (error) {
    failures.push({ name, error });
    console.log(`  FAIL  ${name}: ${error.message}`);
    if (activePage) {
      const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 40);
      await shot(activePage, `fail-${slug}`).catch(() => undefined);
      const dump = await activePage
        .evaluate(() => `${location.pathname}${location.search}\n${document.body.innerText.slice(0, 600)}`)
        .catch(() => '');
      console.log(`        state: ${dump.replace(/\n/g, ' | ')}`);
    }
  }
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function settle(page, ms = 350) {
  await page.waitForNetworkIdle({ idleTime: 250, timeout: 8000 }).catch(() => undefined);
  await sleep(ms);
}

async function waitForPath(page, prefix, timeout = 12000) {
  await page.waitForFunction((p) => location.pathname.startsWith(p), { timeout }, prefix);
}

async function clickText(page, selector, text) {
  const clicked = await page.evaluate(
    (sel, wanted) => {
      const elements = [...document.querySelectorAll(sel)];
      const target = elements.find((el) => (el.textContent ?? '').trim().toLowerCase().includes(wanted.toLowerCase()));
      if (!target) return false;
      target.click();
      return true;
    },
    selector,
    text
  );
  if (!clicked) throw new Error(`no ${selector} containing "${text}"`);
  await settle(page);
}

async function mailChunksFor(email) {
  if (!MAIL_LOG) {
    throw new Error('set MAIL_LOG to the backend output file so the test can read emailed codes');
  }
  const text = await readFile(MAIL_LOG, 'utf8');
  return text.split('[mailer] mode=console').filter((chunk) => chunk.includes(`to=${email}`));
}

async function latestCodeFor(email) {
  const chunks = await mailChunksFor(email);
  const last = chunks[chunks.length - 1];
  if (!last) throw new Error(`no confirmation mail was logged for ${email}`);
  const match = last.match(/(?<!\d)(\d{6})(?!\d)/);
  if (!match) throw new Error(`the mail for ${email} carried no 6-digit code`);
  return match[1];
}

async function latestResetTokenFor(email) {
  const chunks = await mailChunksFor(email);
  const last = chunks[chunks.length - 1];
  const match = last && last.match(/reset-password\?token=([a-f0-9]{16,})/);
  if (!match) throw new Error(`no reset link was logged for ${email}`);
  return match[1];
}

async function bodyText(page) {
  return page.evaluate(() => document.body.innerText);
}

async function shot(page, name) {
  await mkdir(SHOTS, { recursive: true });
  await page.screenshot({ path: join(SHOTS, `${name}.png`) });
}

async function fill(page, selector, value) {
  await page.click(selector);
  await page.keyboard.down('Control');
  await page.keyboard.press('KeyA');
  await page.keyboard.up('Control');
  await page.keyboard.press('Backspace');
  await page.keyboard.type(value, { delay: 5 });
}

async function main() {
  const launchOptions = {
    executablePath: CHROME,
    headless: true,
    args: ['--no-sandbox', '--disable-dev-shm-usage', '--disable-gpu', '--window-size=1280,900'],
    defaultViewport: { width: 1280, height: 900 },
  };

  let browser = await puppeteer.launch(launchOptions);
  let page = await browser.newPage();
  activePage = page;
  const consoleErrors = [];
  const attach = (target) => {
    activePage = target;
    target.on('console', (message) => {
      if (message.type() === 'error') consoleErrors.push(message.text());
    });
    target.on('pageerror', (error) => consoleErrors.push(String(error)));
  };
  attach(page);

  // A long headless session occasionally loses its renderer. Recover with a fresh
  // tab: same browser context, so the signed-in session survives.
  const navigate = async (url, options) => {
    try {
      return await page.goto(url, options);
    } catch (error) {
      if (!/detached Frame|Target closed|Session closed|Connection closed|Protocol error/i.test(String(error))) {
        throw error;
      }
      // The renderer or the whole browser died (long image-heavy sessions can exhaust
      // the container's memory). Start a clean browser and carry on; the browser
      // context keeps the signed-in session in localStorage per origin.
      try {
        page = await browser.newPage();
        attach(page);
      } catch {
        await browser.close().catch(() => undefined);
        browser = await puppeteer.launch(launchOptions);
        page = await browser.newPage();
        attach(page);
      }
      return page.goto(url, options);
    }
  };

  group = 'storefront';
  console.log('\nStorefront');

  await step('home page renders hero, categories and products', async () => {
    await navigate(BASE_URL, { waitUntil: 'networkidle2' });
    await page.waitForSelector('app-product-card', { timeout: 15000 });
    const text = await bodyText(page);
    if (!text.includes('Shop Now')) throw new Error('hero copy missing');
    const cards = await page.$$eval('app-product-card', (nodes) => nodes.length);
    if (cards < 8) throw new Error(`expected at least 8 product cards, saw ${cards}`);
    const categories = await page.$$eval('a[href*="category="]', (nodes) => nodes.length);
    if (categories < 4) throw new Error(`expected category links, saw ${categories}`);
    await shot(page, '01-home');
  });

  await step('shop page lists products', async () => {
    await navigate(`${BASE_URL}/products`, { waitUntil: 'networkidle2' });
    await page.waitForSelector('app-product-card');
    const count = await page.$$eval('app-product-card', (nodes) => nodes.length);
    if (count < 10) throw new Error(`expected a full page of products, saw ${count}`);
    await shot(page, '02-shop');
  });

  await step('search from the header filters the catalogue', async () => {
    await navigate(`${BASE_URL}/products`, { waitUntil: 'networkidle2' });
    await page.waitForSelector('#header-search');
    await fill(page, '#header-search', 'aria');
    await page.keyboard.press('Enter');
    await page.waitForFunction(() => location.search.includes('q=aria'), { timeout: 8000 });
    await settle(page, 800);
    const text = await bodyText(page);
    if (!text.toLowerCase().includes('matching')) throw new Error('search summary missing');
    const names = await page.$$eval('app-product-card h3', (nodes) => nodes.map((n) => n.textContent.trim()));
    if (names.length === 0) throw new Error('no results for aria');
  });

  await step('category filter narrows the list', async () => {
    await navigate(`${BASE_URL}/products?category=audio`, { waitUntil: 'networkidle2' });
    await page.waitForSelector('app-product-card');
    const names = await page.$$eval('app-product-card h3', (nodes) => nodes.map((n) => n.textContent.trim()));
    if (names.length === 0) throw new Error('no audio products');
    const heading = await page.$eval('h1', (node) => node.textContent.trim());
    if (!/audio/i.test(heading)) throw new Error('active collection heading missing');
  });

  await step('product detail shows price, stock and reviews', async () => {
    await navigate(`${BASE_URL}/products?q=aria`, { waitUntil: 'networkidle2' });
    await page.waitForSelector('app-product-card h3 a');
    await page.click('app-product-card h3 a');
    await waitForPath(page, '/products/');
    await page.waitForSelector('h1');
    await settle(page);
    const text = await bodyText(page);
    if (!text.includes('Aria Over-Ear Headphones')) throw new Error('product title missing');
    if (!text.includes('Cash on delivery')) throw new Error('payment note missing');
    if (!text.includes('Customer reviews')) throw new Error('reviews section missing');
    await shot(page, '03-product');
  });

  await step('adding to the cart while signed out asks for a sign in', async () => {
    await clickText(page, 'button', 'Add to cart');
    await waitForPath(page, '/login');
    if (!(await bodyText(page)).includes('Log in to NEXORA')) throw new Error('login page not shown');
  });

  group = 'accounts';
  console.log('\nAccounts');

  await step('a new customer registers and confirms the emailed code', async () => {
    await navigate(`${BASE_URL}/register`, { waitUntil: 'networkidle2' });
    await page.waitForSelector('#name');
    await fill(page, '#name', customer.name);
    await fill(page, '#email', customer.email);
    await fill(page, '#phone', '+20 100 555 0100');
    await fill(page, '#password', customer.password);
    await fill(page, '#confirmPassword', customer.password);
    await clickText(page, 'button[type="submit"]', 'Create account');

    await page.waitForSelector('app-otp-input input', { timeout: 15000 });
    const code = await latestCodeFor(customer.email);
    await page.type('app-otp-input input', code);
    await page.waitForFunction(() => location.pathname === '/', { timeout: 15000 });
    await settle(page, 800);
    const text = await bodyText(page);
    if (!text.includes('Mona')) throw new Error('signed-in name not shown in the header');
  });

  await step('cart add, quantity change and totals', async () => {
    await navigate(`${BASE_URL}/products?q=aria`, { waitUntil: 'networkidle2' });
    await page.waitForSelector('app-product-card h3 a');
    await page.click('app-product-card h3 a');
    await waitForPath(page, '/products/');
    await page.waitForSelector('button');
    await settle(page);
    await clickText(page, 'button', 'Add to cart');
    await sleep(700);
    await navigate(`${BASE_URL}/cart`, { waitUntil: 'networkidle2' });
    await page.waitForSelector('app-cart-page');
    await settle(page, 700);
    let text = await bodyText(page);
    if (!text.includes('Aria Over-Ear Headphones')) throw new Error('cart item missing');
    if (!text.includes('EGP 8,900')) throw new Error('cart line total missing');

    await page.evaluate(() => {
      const buttons = [...document.querySelectorAll('button')];
      const plus = buttons.find((b) => (b.getAttribute('aria-label') ?? '') === 'Increase quantity');
      plus?.click();
    });
    await settle(page, 1000);
    text = await bodyText(page);
    if (!text.includes('EGP 17,800')) throw new Error('subtotal did not update after quantity change');
    await shot(page, '04-cart');
  });

  await step('wishlist saves and lists a product', async () => {
    await navigate(`${BASE_URL}/products?q=aria`, { waitUntil: 'networkidle2' });
    await page.waitForSelector('app-product-card h3 a');
    await page.click('app-product-card h3 a');
    await waitForPath(page, '/products/');
    await settle(page);
    await page.click('button[aria-label="Save to wishlist"]');
    await sleep(800);
    await navigate(`${BASE_URL}/wishlist`, { waitUntil: 'networkidle2' });
    await page.waitForSelector('app-wishlist-page');
    await settle(page, 700);
    const text = await bodyText(page);
    if (!text.includes('Aria Over-Ear Headphones')) throw new Error('wishlist item missing');
  });

  await step('checkout places a cash-on-delivery order', async () => {
    await navigate(`${BASE_URL}/checkout`, { waitUntil: 'networkidle2' });
    await page.waitForSelector('#fullName', { timeout: 12000 });
    await fill(page, '#fullName', customer.name);
    await fill(page, '#phone', '+20 100 555 0100');
    await fill(page, '#street', '14 El Nil Street');
    await fill(page, '#city', 'Cairo');
    await fill(page, '#postalCode', '11511');
    await shot(page, '05-checkout');
    await clickText(page, 'button[type="submit"]', 'Place order');
    await page.waitForFunction(() => location.pathname.startsWith('/orders/'), { timeout: 15000 });
    await settle(page, 900);
    const text = await bodyText(page);
    if (!text.includes('Order ORD-')) throw new Error('order confirmation missing');
    if (!text.includes('Cash on delivery')) throw new Error('payment method missing on the order');
    await shot(page, '06-order');
  });

  await step('order history lists the order', async () => {
    await navigate(`${BASE_URL}/orders`, { waitUntil: 'networkidle2' });
    await page.waitForSelector('app-order-list-page');
    await settle(page, 700);
    const text = await bodyText(page);
    if (!text.includes('ORD-')) throw new Error('order number missing in history');
    if (!/pending/i.test(text)) throw new Error('order status missing');
  });

  await step('a review can be submitted and shows on the product', async () => {
    await navigate(`${BASE_URL}/products?q=aria`, { waitUntil: 'networkidle2' });
    await page.waitForSelector('app-product-card h3 a');
    await page.click('app-product-card h3 a');
    await waitForPath(page, '/products/');
    await settle(page, 800);
    await fill(page, '#review-title', 'Good weight');
    await fill(page, '#review-comment', 'Plates arrived well packed and feel solid.');
    await clickText(page, 'button[type="submit"]', 'Submit review');
    await sleep(1500);
    const text = await bodyText(page);
    if (!text.includes('Good weight')) throw new Error('submitted review not shown');
  });

  await step('forgot password sends a link that sets a new password', async () => {
    await navigate(`${BASE_URL}/forgot-password`, { waitUntil: 'networkidle2' });
    await page.waitForSelector('#email');
    await fill(page, '#email', customer.email);
    await clickText(page, 'button[type="submit"]', 'Send reset link');
    await page.waitForFunction(() => /check your inbox/i.test(document.body.innerText), { timeout: 12000 });

    const token = await latestResetTokenFor(customer.email);
    await navigate(`${BASE_URL}/reset-password?token=${token}`, { waitUntil: 'networkidle2' });
    await page.waitForSelector('#password');
    await fill(page, '#password', 'ResetPassw0rd1');
    await fill(page, '#confirmPassword', 'ResetPassw0rd1');
    await clickText(page, 'button[type="submit"]', 'Save new password');
    await page.waitForFunction(() => location.pathname === '/account', { timeout: 15000 });
    await settle(page, 600);
    const text = await bodyText(page);
    if (!text.includes('Edit Your Profile')) throw new Error('the reset did not sign the customer in');

    customer.password = 'ResetPassw0rd1';
  });

  group = 'admin';
  console.log('\nAdmin');

  await step('admin signs in and sees the overview', async () => {
    await navigate(`${BASE_URL}/account`, { waitUntil: 'networkidle2' });
    await settle(page, 600);
    await page.evaluate(() => {
      const buttons = [...document.querySelectorAll('button')];
      const signOut = buttons.find((b) => b.textContent.trim() === 'Log Out');
      signOut?.click();
    });
    await settle(page, 800);

    await navigate(`${BASE_URL}/login`, { waitUntil: 'networkidle2' });
    await page.waitForSelector('#email');
    await fill(page, '#email', 'admin@nexora.store');
    await fill(page, '#password', 'Admin123!');
    await clickText(page, 'button[type="submit"]', 'Log In');
    await page.waitForFunction(() => location.pathname === '/', { timeout: 12000 });
    await navigate(`${BASE_URL}/admin/overview`, { waitUntil: 'networkidle2' });
    await page.waitForSelector('app-admin-overview-page');
    await settle(page, 900);
    const text = await bodyText(page);
    if (!/revenue this month/i.test(text)) throw new Error('stats cards missing');
    if (!/latest orders/i.test(text)) throw new Error('recent orders missing');
    if (!/best sellers/i.test(text)) throw new Error('best sellers missing');
    await shot(page, '07-admin-overview');
  });

  await step('admin creates a product with an uploaded image', async () => {
    await navigate(`${BASE_URL}/admin/products/new`, { waitUntil: 'networkidle2' });
    await page.waitForSelector('#name');
    await settle(page, 600);

    await fill(page, '#name', 'Test Brass Tray');
    await fill(page, '#brand', 'Qamar');
    await fill(page, '#sku', 'NR-TEST-1');
    await fill(page, '#description', 'A small brass tray for keys and rings, made for the smoke test.');
    await fill(page, '#price', '450');
    await fill(page, '#stock', '7');

    const categoryValue = await page.$eval('#category', (select) => {
      const options = [...select.options].filter((o) => o.value);
      return options[0]?.value ?? '';
    });
    await page.select('#category', categoryValue);

    const fileInput = await page.$('input[type="file"]');
    if (!fileInput) throw new Error('image input missing');
    await fileInput.uploadFile(process.env.UPLOAD_FILE ?? '/tmp/e2e-product.png');
    await page.waitForFunction(() => !!document.querySelector('aside img'), { timeout: 15000 });
    await sleep(600);
    await shot(page, '08-admin-product-form');

    await clickText(page, 'button[type="submit"]', 'Create product');
    await waitForPath(page, '/admin/products');
    await settle(page, 1000);
    const text = await bodyText(page);
    if (!text.includes('Test Brass Tray')) throw new Error('new product not in the list');
    await shot(page, '09-admin-products');
  });

  await step('admin updates an order status', async () => {
    await navigate(`${BASE_URL}/admin/orders`, { waitUntil: 'networkidle2' });
    await page.waitForSelector('app-admin-orders-page');
    await settle(page, 900);
    await page.click('tbody a');
    await waitForPath(page, '/admin/orders/');
    await page.waitForSelector('#status');
    await settle(page, 800);
    await page.select('#status', 'confirmed');
    await fill(page, '#note', 'Confirmed by phone');
    await clickText(page, 'button[type="submit"]', 'Update order');
    await sleep(1500);
    const text = await bodyText(page);
    if (!text.includes('Confirmed')) throw new Error('status was not updated');
  });

  await step('admin sees the new customer', async () => {
    await navigate(`${BASE_URL}/admin/customers`, { waitUntil: 'networkidle2' });
    await page.waitForSelector('app-admin-customers-page');
    await settle(page, 900);
    const text = await bodyText(page);
    if (!text.includes(customer.email)) throw new Error('new customer missing from the list');
  });

  await step('admin categories can be created', async () => {
    await navigate(`${BASE_URL}/admin/categories`, { waitUntil: 'networkidle2' });
    await page.waitForSelector('#category-name');
    await settle(page, 600);
    await fill(page, '#category-name', 'Outdoor');
    await fill(page, '#category-description', 'Balcony and garden pieces');
    await clickText(page, 'button[type="submit"]', 'Add category');
    await sleep(1500);
    const text = await bodyText(page);
    if (!text.includes('Outdoor')) throw new Error('category not created');
    await shot(page, '10-admin-categories');
  });

  const relevantErrors = consoleErrors.filter(
    (message) =>
      !message.includes('favicon') &&
      !/status of (400|401)/.test(message) &&
      !message.toLowerCase().includes('net::err_aborted')
  );

  await browser.close();

  console.log(`\n${passed} steps passed, ${failures.length} failed`);
  if (relevantErrors.length) {
    console.log('\nBrowser console errors:');
    relevantErrors.slice(0, 10).forEach((message) => console.log(` - ${message}`));
  }
  if (failures.length) {
    failures.forEach((failure) => console.log(`\n${failure.name}\n${failure.error.stack}`));
    process.exit(1);
  }
  process.exit(relevantErrors.length ? 2 : 0);
}

main().catch((error) => {
  console.error('Smoke run crashed:', error);
  process.exit(1);
});
