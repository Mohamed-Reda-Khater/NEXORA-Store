'use strict';

/**
 * End-to-end API tests. They boot a throwaway MongoDB, seed the demo data,
 * start the Express app and exercise every flow over HTTP.
 *
 *   npm run test:api
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { MongoMemoryServer } = require('mongodb-memory-server');

let passed = 0;
const failures = [];

async function test(name, fn) {
  try {
    await fn();
    passed += 1;
    console.log(`  PASS  ${name}`);
  } catch (error) {
    failures.push({ name, error });
    console.log(`  FAIL  ${name}`);
    console.log(`        ${error.message}`);
  }
}

function section(title) {
  console.log(`\n${title}`);
}

const PNG_1PX = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8DwHwAFAAH/q842iQAAAABJRU5ErkJggg==',
  'base64'
);

async function main() {
  const mongod = await MongoMemoryServer.create({ instance: { dbName: 'store-test' } });
  process.env.NODE_ENV = 'test';
  process.env.MONGODB_URI = mongod.getUri('store-test');
  process.env.JWT_SECRET = 'integration-test-secret';
  process.env.UPLOAD_DIR = 'uploads';

  const mongoose = require('mongoose');
  const { connectDB } = require('../src/config/db');
  const { loadFixtures } = require('./fixtures');
  const app = require('../src/app');
  const User = require('../src/models/User');
  const AuthToken = require('../src/models/AuthToken');
  const mailer = require('../src/services/mailer');
  const google = require('../src/services/google');
  const stripeProvider = require('../src/services/payments/stripe.provider');
  const env = require('../src/config/env');
  const rateLimit = require('../src/middleware/rateLimit');

  await connectDB(process.env.MONGODB_URI);
  await loadFixtures({ fresh: true });

  const server = app.listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
  const origin = `http://127.0.0.1:${server.address().port}`;
  const base = `${origin}/api`;

  async function api(method, urlPath, { token, body, form, headers: extraHeaders } = {}) {
    const headers = { ...(extraHeaders || {}) };
    if (token) headers.Authorization = `Bearer ${token}`;
    let payload;
    if (form) {
      payload = form;
    } else if (body !== undefined) {
      headers['Content-Type'] = 'application/json';
      payload = JSON.stringify(body);
    }
    const res = await fetch(base + urlPath, { method, headers, body: payload });
    const type = res.headers.get('content-type') || '';
    const data = type.includes('application/json') ? await res.json() : await res.text();
    return { status: res.status, data };
  }

  const ctx = {};

  /** The 6-digit code from the newest message sent to an address. */
  function codeFromMail(email) {
    const message = mailer.lastTo(email);
    if (!message) throw new Error(`no email was sent to ${email}`);
    const match = String(message.text).match(/(?<!\d)(\d{6})(?!\d)/);
    if (!match) throw new Error(`the email to ${email} carried no 6-digit code`);
    return match[1];
  }

  /** The reset token from the newest reset link sent to an address. */
  function resetTokenFromMail(email) {
    const message = mailer.lastTo(email);
    if (!message) throw new Error(`no email was sent to ${email}`);
    const match = String(message.text).match(/reset-password\?token=([a-f0-9]{16,})/);
    if (!match) throw new Error(`the email to ${email} carried no reset link`);
    return match[1];
  }

  /** Registers, reads the code out of the delivered mail and confirms. */
  async function registerAndConfirm(name, email, password) {
    const registered = await api('POST', '/auth/register', { body: { name, email, password } });
    assert.ok([200, 201].includes(registered.status), `register failed: ${registered.status}`);
    const confirmed = await api('POST', '/auth/verify-email', {
      body: { email, code: codeFromMail(email) },
    });
    assert.equal(confirmed.status, 200, `confirm failed: ${JSON.stringify(confirmed.data)}`);
    return confirmed.data;
  }

  section('Public endpoints');
  await test('health check responds', async () => {
    const { status, data } = await api('GET', '/health');
    assert.equal(status, 200);
    assert.equal(data.status, 'ok');
  });

  await test('categories are listed with product counts', async () => {
    const { status, data } = await api('GET', '/categories');
    assert.equal(status, 200);
    assert.equal(data.items.length, 5);
    const audio = data.items.find((c) => c.slug === 'audio');
    assert.ok(audio.productCount >= 5);
  });

  await test('products list is paginated', async () => {
    const { status, data } = await api('GET', '/products?limit=5&page=1');
    assert.equal(status, 200);
    assert.equal(data.items.length, 5);
    assert.equal(data.pagination.total, 26);
    assert.equal(data.pagination.totalPages, 6);
    assert.equal(data.items[0].isActive, undefined);
    assert.ok(data.items[0].slug);
  });

  await test('search matches product names and brands', async () => {
    const byName = await api('GET', '/products?q=aria');
    assert.equal(byName.data.items.length, 1);
    assert.match(byName.data.items[0].name, /aria/i);

    const byBrand = await api('GET', '/products?q=Auralis');
    assert.ok(byBrand.data.items.length >= 2);
    assert.ok(byBrand.data.items.every((p) => /auralis/i.test(p.brand)));
  });

  await test('category and price filters apply', async () => {
    const { data } = await api('GET', '/products?category=audio&minPrice=5000&maxPrice=10000');
    assert.ok(data.items.length >= 2);
    assert.ok(data.items.every((p) => p.price >= 5000 && p.price <= 10000));
    assert.ok(data.items.every((p) => p.category.slug === 'audio'));
  });

  await test('sorting by price ascending works', async () => {
    const { data } = await api('GET', '/products?sort=price-asc&limit=15');
    const prices = data.items.map((p) => p.price);
    assert.deepEqual(prices, [...prices].sort((a, b) => a - b));
  });

  await test('product detail and related products', async () => {
    const list = await api('GET', '/products?q=aria');
    const slug = list.data.items[0].slug;
    const { status, data } = await api('GET', `/products/${slug}`);
    assert.equal(status, 200);
    assert.equal(data.product.slug, slug);
    assert.ok(data.product.description.length > 40);

    const related = await api('GET', `/products/${slug}/related`);
    assert.equal(related.status, 200);
    assert.ok(related.data.items.every((p) => p.slug !== slug));
  });

  await test('unknown product returns 404', async () => {
    const { status } = await api('GET', '/products/does-not-exist');
    assert.equal(status, 404);
  });

  section('Contact form');
  await test('a contact message is saved first and then emailed to the shop owner', async () => {
    rateLimit.reset();
    const ContactMessage = require('../src/models/ContactMessage');
    env.contactEmail = 'owner@nexora.test';

    const { status, data } = await api('POST', '/contact', {
      body: {
        name: 'Hala Sami',
        email: 'hala@example.com',
        phone: '+20 100 000 0000',
        subject: 'استفسار عن الطلب',
        message: 'متى يوصل الطلب رقم ١٢٣؟',
        language: 'ar',
      },
    });
    assert.equal(status, 201, JSON.stringify(data));
    assert.equal(data.delivered, true);
    assert.match(data.reference, /^CM-[A-Z0-9]{6}$/);

    const message = mailer.lastTo('owner@nexora.test');
    assert.ok(message, 'the shop owner received the message');
    assert.equal(message.replyTo, 'hala@example.com', 'a reply goes back to the visitor');
    assert.match(message.subject, /^\[NEXORA\] /);
    assert.ok(message.text.includes('متى يوصل الطلب رقم ١٢٣؟'), 'the body is the visitor text');
    assert.ok(message.text.includes(data.reference), 'the reference is in the mail');

    const stored = await ContactMessage.findOne({ reference: data.reference }).lean();
    assert.equal(stored.status, 'sent');
    assert.equal(stored.email, 'hala@example.com');
    assert.equal(stored.language, 'ar');
    assert.ok(stored.sentAt, 'the send time is recorded');
  });

  await test('CONTACT_EMAIL wins, ADMIN_EMAIL is the fallback', async () => {
    rateLimit.reset();
    env.contactEmail = '';
    env.adminEmail = 'admin@nexora.test';
    const { status } = await api('POST', '/contact', {
      body: { name: 'Fallback Test', email: 'fallback@example.com', phone: '1', message: 'Which inbox gets this one?' },
    });
    assert.equal(status, 201);
    assert.ok(mailer.lastTo('admin@nexora.test'), 'ADMIN_EMAIL received it');
    env.adminEmail = '';
  });

  await test('the contact form validates its fields', async () => {
    rateLimit.reset();
    const badEmail = await api('POST', '/contact', {
      body: { name: 'A', email: 'not-an-email', phone: '1', message: 'hello there' },
    });
    assert.equal(badEmail.status, 422);
    assert.ok(badEmail.data.error.details.some((d) => d.field === 'email'));

    const noMessage = await api('POST', '/contact', {
      body: { name: 'A', email: 'a@example.com', phone: '1', message: '   ' },
    });
    assert.equal(noMessage.status, 422);

    const noName = await api('POST', '/contact', {
      body: { email: 'a@example.com', phone: '1', message: 'a real message' },
    });
    assert.equal(noName.status, 422);
  });

  await test('a filled honeypot is answered normally and dropped', async () => {
    rateLimit.reset();
    const ContactMessage = require('../src/models/ContactMessage');
    const before = await ContactMessage.countDocuments();
    const { status, data } = await api('POST', '/contact', {
      body: {
        name: 'Bot',
        email: 'bot@example.com',
        phone: '1',
        message: 'buy my wonderful products',
        company: 'http://spam.example',
      },
    });
    assert.equal(status, 201);
    assert.equal(data.delivered, true);
    assert.equal(data.reference, null);
    assert.equal(await ContactMessage.countDocuments(), before, 'nothing was stored');
  });

  await test('a mail failure keeps the message and tells the page', async () => {
    rateLimit.reset();
    const ContactMessage = require('../src/models/ContactMessage');
    const original = mailer.send;
    mailer.send = async () => {
      throw new Error('smtp down');
    };
    try {
      const { status, data } = await api('POST', '/contact', {
        body: { name: 'Lost Then Found', email: 'found@example.com', phone: '1', message: 'Do not lose this one.' },
      });
      assert.equal(status, 201);
      assert.equal(data.delivered, false, 'the page is told the mail did not go out');
      assert.ok(data.reference, 'the visitor still gets a reference');

      const stored = await ContactMessage.findOne({ reference: data.reference }).lean();
      assert.ok(stored, 'the message was saved before the mail was tried');
      assert.equal(stored.status, 'failed');
      assert.match(stored.mailError, /smtp down/);
    } finally {
      mailer.send = original;
    }
  });

  await test('the contact form is throttled per connection', async () => {
    rateLimit.reset();
    let last = 0;
    for (let i = 0; i <= env.contactRateLimitMax; i += 1) {
      const { status } = await api('POST', '/contact', {
        body: { name: 'Flood', email: `flood${i}@example.com`, phone: '1', message: 'the same message again' },
      });
      last = status;
    }
    assert.equal(last, 429);
    rateLimit.reset();
  });

  section('Authentication');
  await test('register creates an unconfirmed account and mails a code', async () => {
    const { status, data } = await api('POST', '/auth/register', {
      body: { name: 'Omar Adel', email: 'omar@example.com', password: 'Passw0rd123' },
    });
    assert.equal(status, 201);
    assert.equal(data.token, undefined, 'no token before the address is confirmed');
    assert.equal(data.requiresVerification, true);
    assert.equal(data.email, 'omar@example.com');
    assert.equal(data.expiresInMinutes, env.otpTtlMinutes);
    assert.equal(data.code, undefined, 'the code never travels in the response');

    const message = mailer.lastTo('omar@example.com');
    assert.ok(message, 'a confirmation email was sent');
    assert.match(message.subject, /confirmation code/i);
    assert.match(message.text, /(\d{6})/);

    const user = await User.findOne({ email: 'omar@example.com' });
    assert.equal(user.emailVerified, false);
    assert.equal(user.passwordSet, true);
    assert.notEqual(user.passwordHash, 'Passw0rd123', 'the password is stored hashed');

    const stored = await AuthToken.findOne({ user: user._id, purpose: 'email_verification' }).select('+codeHash');
    assert.ok(stored, 'the code is stored');
    assert.notEqual(stored.codeHash, codeFromMail('omar@example.com'), 'the code is stored hashed');
  });

  await test('an unconfirmed account cannot sign in and is told why', async () => {
    const { status, data } = await api('POST', '/auth/login', {
      body: { email: 'omar@example.com', password: 'Passw0rd123' },
    });
    assert.equal(status, 403);
    assert.equal(data.error.code, 'EMAIL_NOT_VERIFIED');
    assert.equal(data.token, undefined);
  });

  await test('the emailed code confirms the account and returns a token', async () => {
    const code = codeFromMail('omar@example.com');
    const { status, data } = await api('POST', '/auth/verify-email', {
      body: { email: 'omar@example.com', code },
    });
    assert.equal(status, 200);
    assert.ok(data.token);
    assert.equal(data.user.role, 'customer');
    assert.equal(data.user.emailVerified, true);
    assert.equal(data.user.passwordHash, undefined);
    ctx.customerToken = data.token;
    ctx.customerId = data.user._id;

    const welcome = mailer.lastTo('omar@example.com');
    assert.match(welcome.subject, /welcome/i);

    const used = await api('POST', '/auth/verify-email', { body: { email: 'omar@example.com', code } });
    assert.equal(used.status, 400, 'a code works once');
    assert.equal(used.data.error.code, 'EMAIL_ALREADY_VERIFIED');
  });

  await test('a wrong code is refused without confirming the account', async () => {
    rateLimit.reset();
    await api('POST', '/auth/register', {
      body: { name: 'Hala Nabil', email: 'hala@example.com', password: 'Passw0rd123' },
    });
    const real = codeFromMail('hala@example.com');
    const wrong = real === '000000' ? '111111' : '000000';

    const { status, data } = await api('POST', '/auth/verify-email', {
      body: { email: 'hala@example.com', code: wrong },
    });
    assert.equal(status, 400);
    assert.equal(data.error.code, 'OTP_INVALID');
    assert.equal(data.error.details[0].message, String(env.otpMaxAttempts - 1), 'attempts are counted');

    const user = await User.findOne({ email: 'hala@example.com' });
    assert.equal(user.emailVerified, false);
    ctx.hala = { email: 'hala@example.com', code: real };
  });

  await test('too many wrong codes lock the code until a new one is asked for', async () => {
    rateLimit.reset();
    for (let attempt = 2; attempt <= env.otpMaxAttempts; attempt += 1) {
      const { status, data } = await api('POST', '/auth/verify-email', {
        body: { email: ctx.hala.email, code: '999999' },
      });
      const last = attempt === env.otpMaxAttempts;
      assert.equal(status, last ? 429 : 400);
      assert.equal(data.error.code, last ? 'OTP_TOO_MANY_ATTEMPTS' : 'OTP_INVALID');
    }

    const locked = await api('POST', '/auth/verify-email', {
      body: { email: ctx.hala.email, code: ctx.hala.code },
    });
    assert.equal(locked.status, 429, 'the real code no longer works after too many tries');
  });

  await test('resend is throttled, then sends a code that replaces the old one', async () => {
    rateLimit.reset();
    const countMail = () => mailer.outbox.filter((m) => m.to === ctx.hala.email).length;
    const before = countMail();

    const early = await api('POST', '/auth/resend-otp', { body: { email: ctx.hala.email } });
    assert.equal(early.status, 200);
    assert.equal(countMail(), before, 'inside the cooldown nothing new is sent');

    const throttled = await api('POST', '/auth/resend-otp', { body: { email: ctx.hala.email } });
    assert.equal(throttled.status, 429, 'a second send within the cooldown is refused');
    assert.ok(throttled.data.error.retryAfterSeconds > 0);

    // Pretend the cooldown has passed, exactly as it would after a minute.
    rateLimit.reset();
    const stale = await AuthToken.findOne({ email: ctx.hala.email, purpose: 'email_verification' });
    stale.sentAt = new Date(Date.now() - (env.otpResendCooldownSeconds + 5) * 1000);
    await stale.save();

    const second = await api('POST', '/auth/resend-otp', { body: { email: ctx.hala.email } });
    assert.equal(second.status, 200);
    assert.equal(second.data.resendAfterSeconds, env.otpResendCooldownSeconds);
    assert.equal(countMail(), before + 1, 'a fresh code went out');

    const fresh = codeFromMail(ctx.hala.email);
    const oldCode = await api('POST', '/auth/verify-email', {
      body: { email: ctx.hala.email, code: ctx.hala.code },
    });
    assert.equal(oldCode.status, 400, 'the previous code stops working');

    const confirmed = await api('POST', '/auth/verify-email', {
      body: { email: ctx.hala.email, code: fresh },
    });
    assert.equal(confirmed.status, 200);
    assert.ok(confirmed.data.token);
  });

  await test('an expired code is refused', async () => {
    rateLimit.reset();
    await api('POST', '/auth/register', {
      body: { name: 'Expired Code', email: 'expired@example.com', password: 'Passw0rd123' },
    });
    const code = codeFromMail('expired@example.com');
    const record = await AuthToken.findOne({ email: 'expired@example.com', purpose: 'email_verification' });
    record.expiresAt = new Date(Date.now() - 1000);
    await record.save();

    const { status, data } = await api('POST', '/auth/verify-email', {
      body: { email: 'expired@example.com', code },
    });
    assert.equal(status, 400);
    assert.equal(data.error.code, 'OTP_EXPIRED');
  });

  await test('resend never reveals whether an address is registered', async () => {
    rateLimit.reset();
    const known = await api('POST', '/auth/resend-otp', { body: { email: 'expired@example.com' } });
    rateLimit.reset();
    const unknown = await api('POST', '/auth/resend-otp', { body: { email: 'nobody-here@example.com' } });
    assert.equal(known.status, 200);
    assert.equal(unknown.status, 200);
    assert.deepEqual(Object.keys(known.data).sort(), Object.keys(unknown.data).sort());
    assert.equal(known.data.message, unknown.data.message);
  });

  await test('duplicate email is rejected with 409', async () => {
    const { status } = await api('POST', '/auth/register', {
      body: { name: 'Omar Again', email: 'omar@example.com', password: 'Passw0rd123' },
    });
    assert.equal(status, 409);
  });

  await test('weak password is rejected with 422 and field details', async () => {
    const { status, data } = await api('POST', '/auth/register', {
      body: { name: 'Weak', email: 'weak@example.com', password: 'abc' },
    });
    assert.equal(status, 422);
    assert.ok(Array.isArray(data.error.details));
    assert.ok(data.error.details.some((d) => d.field === 'password'));
  });

  await test('wrong password returns 401', async () => {
    const { status } = await api('POST', '/auth/login', {
      body: { email: 'omar@example.com', password: 'WrongPass1' },
    });
    assert.equal(status, 401);
  });

  await test('login returns a token and /me returns the profile', async () => {
    const login = await api('POST', '/auth/login', {
      body: { email: 'omar@example.com', password: 'Passw0rd123' },
    });
    assert.equal(login.status, 200);
    const me = await api('GET', '/auth/me', { token: login.data.token });
    assert.equal(me.status, 200);
    assert.equal(me.data.user.email, 'omar@example.com');
  });

  await test('/me without a token returns 401', async () => {
    const { status } = await api('GET', '/auth/me');
    assert.equal(status, 401);
  });

  await test('profile update persists', async () => {
    const { status, data } = await api('PATCH', '/auth/me', {
      token: ctx.customerToken,
      body: { name: 'Omar A. Adel', phone: '+20 111 222 3333' },
    });
    assert.equal(status, 200);
    assert.equal(data.user.name, 'Omar A. Adel');
    assert.equal(data.user.phone, '+20 111 222 3333');
  });

  await test('the optional Arabic name is saved, cleared and length-checked', async () => {
    const saved = await api('PATCH', '/auth/me', {
      token: ctx.customerToken,
      body: { nameAr: 'عمر عادل' },
    });
    assert.equal(saved.status, 200);
    assert.equal(saved.data.user.nameAr, 'عمر عادل');
    assert.equal(saved.data.user.name, 'Omar A. Adel', 'the Latin name is untouched');

    const me = await api('GET', '/auth/me', { token: ctx.customerToken });
    assert.equal(me.data.user.nameAr, 'عمر عادل');

    const tooLong = await api('PATCH', '/auth/me', {
      token: ctx.customerToken,
      body: { nameAr: 'ا'.repeat(81) },
    });
    assert.equal(tooLong.status, 422);

    const cleared = await api('PATCH', '/auth/me', {
      token: ctx.customerToken,
      body: { nameAr: '' },
    });
    assert.equal(cleared.status, 200);
    assert.equal(cleared.data.user.nameAr, '');

    // Put it back for the admin list checks further down.
    await api('PATCH', '/auth/me', { token: ctx.customerToken, body: { nameAr: 'عمر عادل' } });
  });

  await test('changing the email address asks for a new confirmation', async () => {
    rateLimit.reset();
    const created = await registerAndConfirm('Mona Adel', 'mona@example.com', 'Passw0rd123');

    const changed = await api('PATCH', '/auth/me', {
      token: created.token,
      body: { email: 'mona.new@example.com' },
    });
    assert.equal(changed.status, 200);
    assert.equal(changed.data.requiresVerification, true);
    assert.equal(changed.data.email, 'mona.new@example.com');

    const blocked = await api('POST', '/auth/login', {
      body: { email: 'mona.new@example.com', password: 'Passw0rd123' },
    });
    assert.equal(blocked.status, 403, 'the new address has to be confirmed first');
    assert.equal(blocked.data.error.code, 'EMAIL_NOT_VERIFIED');

    const confirmed = await api('POST', '/auth/verify-email', {
      body: { email: 'mona.new@example.com', code: codeFromMail('mona.new@example.com') },
    });
    assert.equal(confirmed.status, 200);
  });

  section('Password reset');
  await test('forgot password answers the same whether or not the address exists', async () => {
    rateLimit.reset();
    await registerAndConfirm('Rana Fouad', 'rana@example.com', 'Passw0rd123');

    const known = await api('POST', '/auth/forgot-password', { body: { email: 'rana@example.com' } });
    rateLimit.reset();
    const unknown = await api('POST', '/auth/forgot-password', { body: { email: 'ghost@example.com' } });

    assert.equal(known.status, 200);
    assert.equal(unknown.status, 200);
    assert.equal(known.data.message, unknown.data.message);
    assert.equal(mailer.lastTo('ghost@example.com'), null, 'nothing is sent to an unknown address');
    assert.ok(mailer.lastTo('rana@example.com'), 'the reset mail went out');
    assert.match(mailer.lastTo('rana@example.com').subject, /reset your nexora password/i);
  });

  await test('the reset link sets a new password, works once and ends old sessions', async () => {
    rateLimit.reset();
    const oldSession = await api('POST', '/auth/login', {
      body: { email: 'rana@example.com', password: 'Passw0rd123' },
    });
    assert.equal(oldSession.status, 200);

    // Drop the link sent a moment ago so this test gets its own.
    await AuthToken.deleteMany({ email: 'rana@example.com', purpose: 'password_reset' });
    await api('POST', '/auth/forgot-password', { body: { email: 'rana@example.com' } });
    const token = resetTokenFromMail('rana@example.com');

    const reset = await api('POST', '/auth/reset-password', { body: { token, password: 'BrandNew99' } });
    assert.equal(reset.status, 200);
    assert.ok(reset.data.token, 'the new password signs the owner in');

    const stale = await api('GET', '/auth/me', { token: oldSession.data.token });
    assert.equal(stale.status, 401, 'sessions opened before the reset stop working');

    const reused = await api('POST', '/auth/reset-password', { body: { token, password: 'Another999' } });
    assert.equal(reused.status, 400);
    assert.equal(reused.data.error.code, 'RESET_TOKEN_INVALID');

    const oldPassword = await api('POST', '/auth/login', {
      body: { email: 'rana@example.com', password: 'Passw0rd123' },
    });
    assert.equal(oldPassword.status, 401);

    const newPassword = await api('POST', '/auth/login', {
      body: { email: 'rana@example.com', password: 'BrandNew99' },
    });
    assert.equal(newPassword.status, 200);
    assert.match(mailer.lastTo('rana@example.com').subject, /password was changed/i);
  });

  await test('an expired reset link is refused', async () => {
    rateLimit.reset();
    await AuthToken.deleteMany({ email: 'rana@example.com', purpose: 'password_reset' });
    await api('POST', '/auth/forgot-password', { body: { email: 'rana@example.com' } });
    const token = resetTokenFromMail('rana@example.com');

    const record = await AuthToken.findOne({ email: 'rana@example.com', purpose: 'password_reset' });
    record.expiresAt = new Date(Date.now() - 1000);
    await record.save();

    const { status, data } = await api('POST', '/auth/reset-password', {
      body: { token, password: 'Another999' },
    });
    assert.equal(status, 400);
    assert.equal(data.error.code, 'RESET_TOKEN_INVALID');
  });

  await test('a reset also confirms an address that never finished signing up', async () => {
    rateLimit.reset();
    const unconfirmed = await User.findOne({ email: 'expired@example.com' });
    assert.equal(unconfirmed.emailVerified, false);

    await api('POST', '/auth/forgot-password', { body: { email: 'expired@example.com' } });
    const token = resetTokenFromMail('expired@example.com');
    const { status, data } = await api('POST', '/auth/reset-password', {
      body: { token, password: 'FreshStart9' },
    });
    assert.equal(status, 200);
    assert.equal(data.user.emailVerified, true);
  });

  await test('the forgot endpoint stops answering after too many requests', async () => {
    rateLimit.reset();
    let last = 0;
    for (let i = 0; i <= env.forgotRateLimitMax; i += 1) {
      const { status } = await api('POST', '/auth/forgot-password', { body: { email: `flood${i}@example.com` } });
      last = status;
    }
    assert.equal(last, 429);
    rateLimit.reset();
  });

  section('Google sign-in');
  await test('without keys the endpoint fails cleanly instead of crashing', async () => {
    const savedId = env.googleClientId;
    const savedSecret = env.googleClientSecret;
    env.googleClientId = '';
    env.googleClientSecret = '';

    try {
      const start = await api('GET', '/auth/google?format=json');
      assert.equal(start.status, 503);
      assert.equal(start.data.error.code, 'GOOGLE_NOT_CONFIGURED');
      assert.match(start.data.error.message, /not configured/i);

      const callback = await fetch(`${base}/auth/google/callback?code=abc`, { redirect: 'manual' });
      assert.equal(callback.status, 302);
      assert.match(callback.headers.get('location'), /error=GOOGLE_NOT_CONFIGURED/);
    } finally {
      env.googleClientId = savedId;
      env.googleClientSecret = savedSecret;
    }
  });

  await test('the start endpoint hands back a Google consent URL', async () => {
    env.googleClientId = 'test-client-id';
    env.googleClientSecret = 'test-client-secret';
    env.googleRedirectUri = 'http://localhost:4000/api/auth/google/callback';

    const { status, data } = await api('GET', '/auth/google?format=json');
    assert.equal(status, 200);
    assert.match(data.url, /^https:\/\/accounts\.google\.com\/o\/oauth2\/v2\/auth\?/);
    assert.match(data.url, /client_id=test-client-id/);
    assert.match(data.url, /redirect_uri=http%3A%2F%2Flocalhost%3A4000%2Fapi%2Fauth%2Fgoogle%2Fcallback/);
    assert.match(data.url, /scope=openid\+email\+profile/);

    const redirect = await fetch(`${base}/auth/google`, { redirect: 'manual' });
    assert.equal(redirect.status, 302);
    assert.match(redirect.headers.get('location'), /accounts\.google\.com/);
  });

  await test('the callback creates a confirmed account from the Google profile', async () => {
    const original = google.exchangeCode;
    google.exchangeCode = async () => ({
      sub: 'google-sub-100',
      email: 'ghada@example.com',
      emailVerified: true,
      name: 'Ghada Sami',
      picture: '',
    });

    try {
      const res = await fetch(`${base}/auth/google/callback?code=fake-code`, { redirect: 'manual' });
      assert.equal(res.status, 302);
      const location = res.headers.get('location');
      assert.match(location, /\/auth\/google\/callback\?token=/);

      const token = decodeURIComponent(location.split('token=')[1]);
      const me = await api('GET', '/auth/me', { token });
      assert.equal(me.status, 200);
      assert.equal(me.data.user.email, 'ghada@example.com');
      assert.equal(me.data.user.name, 'Ghada Sami');
      assert.equal(me.data.user.emailVerified, true, 'a Google account counts as confirmed');
      assert.equal(me.data.user.passwordSet, false);
      ctx.googleUserId = me.data.user._id;

      const stored = await User.findOne({ email: 'ghada@example.com' });
      assert.equal(stored.googleId, 'google-sub-100');

      const passwordLogin = await api('POST', '/auth/login', {
        body: { email: 'ghada@example.com', password: 'whatever1' },
      });
      assert.equal(passwordLogin.status, 401, 'there is no password on that account');
    } finally {
      google.exchangeCode = original;
    }
  });

  await test('the same Google account signs in again without a duplicate', async () => {
    const original = google.exchangeCode;
    google.exchangeCode = async () => ({
      sub: 'google-sub-100',
      email: 'ghada@example.com',
      emailVerified: true,
      name: 'Ghada Sami',
      picture: '',
    });

    try {
      const res = await fetch(`${base}/auth/google/callback?code=another-code`, { redirect: 'manual' });
      const token = decodeURIComponent(res.headers.get('location').split('token=')[1]);
      const me = await api('GET', '/auth/me', { token });
      assert.equal(me.status, 200);
      assert.equal(me.data.user._id, ctx.googleUserId);
      assert.equal(await User.countDocuments({ email: 'ghada@example.com' }), 1);
    } finally {
      google.exchangeCode = original;
    }
  });

  await test('the callback links an existing account by verified email', async () => {
    const original = google.exchangeCode;
    google.exchangeCode = async () => ({
      sub: 'google-sub-200',
      email: 'omar@example.com',
      emailVerified: true,
      name: 'Omar Adel',
      picture: '',
    });

    try {
      const res = await fetch(`${base}/auth/google/callback?code=link-code`, { redirect: 'manual' });
      const token = decodeURIComponent(res.headers.get('location').split('token=')[1]);
      const me = await api('GET', '/auth/me', { token });
      assert.equal(me.status, 200);
      assert.equal(me.data.user._id, ctx.customerId, 'the existing account is reused');

      const stored = await User.findOne({ email: 'omar@example.com' });
      assert.equal(stored.googleId, 'google-sub-200');
      assert.equal(await User.countDocuments({ email: 'omar@example.com' }), 1);
    } finally {
      google.exchangeCode = original;
    }
  });

  await test('a Google profile with an unverified email is refused', async () => {
    const original = google.exchangeCode;
    google.exchangeCode = async () => ({
      sub: 'google-sub-300',
      email: 'unverified@example.com',
      emailVerified: false,
      name: 'Unverified',
      picture: '',
    });

    try {
      const res = await fetch(`${base}/auth/google/callback?code=unverified`, { redirect: 'manual' });
      assert.equal(res.status, 302);
      assert.match(res.headers.get('location'), /error=GOOGLE_EMAIL_UNVERIFIED/);
      assert.equal(await User.countDocuments({ email: 'unverified@example.com' }), 0);
    } finally {
      google.exchangeCode = original;
    }
  });

  await test('a failed code exchange sends the browser back to the login page', async () => {
    const original = google.exchangeCode;
    google.exchangeCode = async () => {
      throw new Error('invalid_grant');
    };

    try {
      const res = await fetch(`${base}/auth/google/callback?code=expired`, { redirect: 'manual' });
      assert.equal(res.status, 302);
      assert.match(res.headers.get('location'), /error=GOOGLE_FAILED/);
    } finally {
      google.exchangeCode = original;
    }
  });

  section('Addresses');
  await test('address can be created and becomes the default', async () => {
    const { status, data } = await api('POST', '/users/me/addresses', {
      token: ctx.customerToken,
      body: {
        label: 'Home',
        fullName: 'Omar Adel',
        phone: '+20 111 222 3333',
        street: '5 Tahrir Street',
        city: 'Cairo',
        country: 'Egypt',
      },
    });
    assert.equal(status, 201);
    assert.equal(data.addresses.length, 1);
    assert.equal(data.addresses[0].isDefault, true);
    ctx.addressId = data.addresses[0]._id;
  });

  await test('address validation rejects missing fields', async () => {
    const { status } = await api('POST', '/users/me/addresses', {
      token: ctx.customerToken,
      body: { label: 'Work' },
    });
    assert.equal(status, 422);
  });

  await test('second address can be set as default', async () => {
    const created = await api('POST', '/users/me/addresses', {
      token: ctx.customerToken,
      body: {
        label: 'Work',
        fullName: 'Omar Adel',
        phone: '+20 111 222 3333',
        street: '9 Nile Corniche',
        city: 'Giza',
        country: 'Egypt',
        isDefault: true,
      },
    });
    assert.equal(created.status, 201);
    const defaults = created.data.addresses.filter((a) => a.isDefault);
    assert.equal(defaults.length, 1);
    assert.equal(defaults[0].label, 'Work');
    ctx.workAddressId = defaults[0]._id;
  });

  await test('address can be updated and deleted', async () => {
    const updated = await api('PATCH', `/users/me/addresses/${ctx.workAddressId}`, {
      token: ctx.customerToken,
      body: {
        fullName: 'Omar Adel',
        phone: '+20 111 222 3333',
        street: '10 Nile Corniche',
        city: 'Giza',
        country: 'Egypt',
      },
    });
    assert.equal(updated.status, 200);
    assert.ok(updated.data.addresses.find((a) => a._id === ctx.workAddressId).street.includes('10 Nile'));

    const removed = await api('DELETE', `/users/me/addresses/${ctx.workAddressId}`, {
      token: ctx.customerToken,
    });
    assert.equal(removed.status, 200);
    assert.equal(removed.data.addresses.length, 1);
    assert.equal(removed.data.addresses[0].isDefault, true);
  });

  section('Cart');
  await test('product can be added to the cart', async () => {
    const products = await api('GET', '/products?q=aria');
    ctx.product = products.data.items[0];
    const { status, data } = await api('POST', '/cart/items', {
      token: ctx.customerToken,
      body: { productId: ctx.product._id, quantity: 2 },
    });
    assert.equal(status, 201);
    assert.equal(data.items.length, 1);
    assert.equal(data.items[0].quantity, 2);
    assert.equal(data.subtotal, 17800);
    assert.equal(data.shippingFee, 0, 'orders above the threshold ship free');
    assert.equal(data.total, 17800);
  });

  await test('adding the same product increases quantity', async () => {
    const { data } = await api('POST', '/cart/items', {
      token: ctx.customerToken,
      body: { productId: ctx.product._id, quantity: 1 },
    });
    assert.equal(data.items[0].quantity, 3);
  });

  await test('quantity can be changed and the totals follow', async () => {
    const { status, data } = await api('PATCH', `/cart/items/${ctx.product._id}`, {
      token: ctx.customerToken,
      body: { quantity: 2 },
    });
    assert.equal(status, 200);
    assert.equal(data.items[0].quantity, 2);
    assert.equal(data.subtotal, 17800);
  });

  await test('cart cannot exceed available stock', async () => {
    const { status } = await api('PATCH', `/cart/items/${ctx.product._id}`, {
      token: ctx.customerToken,
      body: { quantity: 99 },
    });
    assert.equal(status, 400);
  });

  await test('out-of-stock product is rejected', async () => {
    const list = await api('GET', '/products?limit=50');
    const outOfStock = list.data.items.find((p) => p.stock === 0);
    const { status } = await api('POST', '/cart/items', {
      token: ctx.customerToken,
      body: { productId: outOfStock._id, quantity: 1 },
    });
    assert.equal(status, 400);
  });

  await test('cart requires authentication', async () => {
    const { status } = await api('GET', '/cart');
    assert.equal(status, 401);
  });

  await test('a cart item can be deleted', async () => {
    const { status, data } = await api('DELETE', `/cart/items/${ctx.product._id}`, {
      token: ctx.customerToken,
    });
    assert.equal(status, 200);
    assert.equal(data.items.length, 0);
    assert.equal(data.subtotal, 0);
    assert.equal(data.total, 0);
  });

  await test('deleting an item that is not in the cart returns 404', async () => {
    const { status } = await api('DELETE', `/cart/items/${ctx.product._id}`, {
      token: ctx.customerToken,
    });
    assert.equal(status, 404);
  });

  await test('quantity 0 removes the item', async () => {
    await api('POST', '/cart/items', {
      token: ctx.customerToken,
      body: { productId: ctx.product._id, quantity: 1 },
    });
    const { status, data } = await api('PATCH', `/cart/items/${ctx.product._id}`, {
      token: ctx.customerToken,
      body: { quantity: 0 },
    });
    assert.equal(status, 200);
    assert.equal(data.items.length, 0);
  });

  await test('clear cart empties it', async () => {
    await api('POST', '/cart/items', {
      token: ctx.customerToken,
      body: { productId: ctx.product._id, quantity: 1 },
    });
    const { status, data } = await api('DELETE', '/cart', { token: ctx.customerToken });
    assert.equal(status, 200);
    assert.equal(data.items.length, 0);
  });

  await test('cart holds two units for the checkout tests', async () => {
    const { status, data } = await api('POST', '/cart/items', {
      token: ctx.customerToken,
      body: { productId: ctx.product._id, quantity: 2 },
    });
    assert.equal(status, 201);
    assert.equal(data.items[0].quantity, 2);
    assert.equal(data.subtotal, 17800);
  });

  section('Wishlist');
  await test('wishlist add, list and remove', async () => {
    const added = await api('POST', `/wishlist/${ctx.product._id}`, { token: ctx.customerToken });
    assert.equal(added.status, 201);
    assert.equal(added.data.count, 1);

    const again = await api('POST', `/wishlist/${ctx.product._id}`, { token: ctx.customerToken });
    assert.equal(again.data.count, 1, 'adding twice does not duplicate');

    const listed = await api('GET', '/wishlist', { token: ctx.customerToken });
    assert.equal(listed.data.items[0].slug, ctx.product.slug);

    const removed = await api('DELETE', `/wishlist/${ctx.product._id}`, { token: ctx.customerToken });
    assert.equal(removed.data.count, 0);
  });

  section('Checkout and orders');
  await test('checkout creates an order, snapshots items and clears the cart', async () => {
    const before = await api('GET', `/products/${ctx.product.slug}`);
    const stockBefore = before.data.product.stock;

    const { status, data } = await api('POST', '/orders', {
      token: ctx.customerToken,
      body: { addressId: ctx.addressId, paymentMethod: 'cod', customerNote: 'Please call on arrival' },
    });
    assert.equal(status, 201);
    assert.equal(data.order.items[0].name, ctx.product.name);
    assert.equal(data.order.items[0].price, ctx.product.price);
    assert.equal(data.order.items[0].quantity, 2);
    assert.equal(data.order.total, 17800);
    assert.equal(data.order.paymentMethod, 'cod');
    assert.equal(data.order.paymentStatus, 'pending');
    assert.equal(data.order.status, 'pending');
    assert.equal(data.order.shippingAddress.city, 'Cairo');
    assert.ok(data.payment.instructions.length > 0);
    ctx.orderId = data.order._id;
    ctx.orderNumber = data.order.orderNumber;

    const after = await api('GET', `/products/${ctx.product.slug}`);
    assert.equal(after.data.product.stock, stockBefore - 2, 'stock is reserved');

    const cart = await api('GET', '/cart', { token: ctx.customerToken });
    assert.equal(cart.data.items.length, 0);
  });

  await test('order snapshot survives a product price change', async () => {
    const adminLogin = await api('POST', '/auth/login', {
      body: { email: 'admin@nexora.store', password: 'Admin123!' },
    });
    ctx.adminToken = adminLogin.data.token;
    const product = await api('GET', '/products?q=aria');
    const id = product.data.items[0]._id;
    await api('PATCH', `/admin/products/${id}`, {
      token: ctx.adminToken,
      body: { price: 9999, name: 'Renamed After Purchase' },
    });
    const order = await api('GET', `/orders/${ctx.orderId}`, { token: ctx.customerToken });
    assert.equal(order.data.order.items[0].price, ctx.product.price);
    assert.equal(order.data.order.items[0].name, ctx.product.name);
    await api('PATCH', `/admin/products/${id}`, {
      token: ctx.adminToken,
      body: { price: ctx.product.price, name: ctx.product.name },
    });
  });

  await test('order history and detail are scoped to the customer', async () => {
    const list = await api('GET', '/orders', { token: ctx.customerToken });
    assert.equal(list.status, 200);
    assert.equal(list.data.pagination.total, 1);

    const detail = await api('GET', `/orders/${ctx.orderId}`, { token: ctx.customerToken });
    assert.equal(detail.status, 200);
    assert.equal(detail.data.order.orderNumber, ctx.orderNumber);
  });

  await test("another customer cannot read the order", async () => {
    const other = await registerAndConfirm('Nada Ali', 'nada@example.com', 'Passw0rd123');
    const { status } = await api('GET', `/orders/${ctx.orderId}`, { token: other.token });
    assert.equal(status, 404);
  });

  await test('checkout without an address is rejected', async () => {
    await api('POST', '/cart/items', {
      token: ctx.customerToken,
      body: { productId: ctx.product._id, quantity: 1 },
    });
    const { status } = await api('POST', '/orders', { token: ctx.customerToken, body: {} });
    assert.equal(status, 400);
  });

  await test('customer can cancel a pending order and stock returns', async () => {
    const before = await api('GET', `/products/${ctx.product.slug}`);
    const created = await api('POST', '/orders', {
      token: ctx.customerToken,
      body: { addressId: ctx.addressId, paymentMethod: 'cod' },
    });
    assert.equal(created.status, 201);
    const afterOrder = await api('GET', `/products/${ctx.product.slug}`);
    assert.equal(afterOrder.data.product.stock, before.data.product.stock - 1);

    const cancelled = await api('POST', `/orders/${created.data.order._id}/cancel`, {
      token: ctx.customerToken,
    });
    assert.equal(cancelled.status, 200);
    assert.equal(cancelled.data.order.status, 'cancelled');

    const afterCancel = await api('GET', `/products/${ctx.product.slug}`);
    assert.equal(afterCancel.data.product.stock, before.data.product.stock);
  });

  section('Card payments (Stripe)');

  // A stand-in for the Stripe SDK: it records the parameters our code sends and
  // accepts exactly one signature, so the webhook can be exercised end to end
  // without a network call.
  const stripeCalls = { create: null, created: 0, refund: null };
  const fakeStripe = {
    checkout: {
      sessions: {
        async create(params) {
          stripeCalls.create = params;
          stripeCalls.created += 1;
          const id = `cs_test_mock_${1000 + stripeCalls.created}`;
          return {
            id,
            object: 'checkout.session',
            url: `https://checkout.stripe.com/c/pay/${id}`,
            payment_status: 'unpaid',
          };
        },
        async retrieve(id) {
          return {
            id,
            object: 'checkout.session',
            payment_status: 'paid',
            payment_intent: 'pi_test_retrieved',
          };
        },
      },
    },
    refunds: {
      async create(params) {
        stripeCalls.refund = params;
        return { id: 're_test_mock_1', object: 'refund', amount: 100, status: 'succeeded' };
      },
    },
    webhooks: {
      constructEvent(payload, signature) {
        if (signature !== 't=1,v1=good') {
          throw new Error('No signatures found matching the expected signature for payload');
        }
        return JSON.parse(Buffer.isBuffer(payload) ? payload.toString('utf8') : String(payload));
      },
    },
  };

  await test('card payment is hidden and refused while Stripe is not configured', async () => {
    const methods = await api('GET', '/payment-methods');
    assert.equal(methods.status, 200);
    assert.deepEqual(methods.data.items.map((m) => m.method), ['cod']);

    await api('POST', '/cart/items', {
      token: ctx.customerToken,
      body: { productId: ctx.product._id, quantity: 1 },
    });
    const before = await api('GET', `/products/${ctx.product.slug}`);

    const refused = await api('POST', '/orders', {
      token: ctx.customerToken,
      body: { addressId: ctx.addressId, paymentMethod: 'card' },
    });
    assert.equal(refused.status, 501);
    assert.equal(refused.data.error.code, 'STRIPE_NOT_CONFIGURED');
    assert.match(refused.data.error.message, /Card payments are not enabled/);

    const after = await api('GET', `/products/${ctx.product.slug}`);
    assert.equal(after.data.product.stock, before.data.product.stock, 'no stock is held for a refused card order');
    const cart = await api('GET', '/cart', { token: ctx.customerToken });
    assert.equal(cart.data.items.length, 1, 'the cart is untouched');
  });

  await test('a card order opens a Stripe Checkout Session and stays unpaid', async () => {
    // Card rides on the keys: setting them is all it takes to switch it on.
    delete process.env.STRIPE_ENABLED;
    env.stripeSecretKey = 'sk_test_mock';
    env.stripePublishableKey = 'pk_test_mock';
    env.stripeWebhookSecret = 'whsec_mock';
    env.stripeCurrency = 'egp';
    stripeProvider.setClient(fakeStripe);

    const methods = await api('GET', '/payment-methods');
    assert.deepEqual(methods.data.items.map((m) => m.method).sort(), ['card', 'cod']);

    // STRIPE_ENABLED=false is the one thing that hides card again.
    process.env.STRIPE_ENABLED = 'false';
    const hidden = await api('GET', '/payment-methods');
    assert.deepEqual(hidden.data.items.map((m) => m.method), ['cod'], 'STRIPE_ENABLED=false hides card');
    delete process.env.STRIPE_ENABLED;
    const shown = await api('GET', '/payment-methods');
    assert.deepEqual(shown.data.items.map((m) => m.method).sort(), ['card', 'cod']);

    const before = await api('GET', `/products/${ctx.product.slug}`);
    const created = await api('POST', '/orders', {
      token: ctx.customerToken,
      body: { addressId: ctx.addressId, paymentMethod: 'card' },
    });
    assert.equal(created.status, 201);
    assert.equal(created.data.order.paymentMethod, 'card');
    assert.equal(created.data.order.paymentStatus, 'pending');
    assert.equal(created.data.order.status, 'pending');
    assert.equal(created.data.order.paymentSessionId, 'cs_test_mock_1001');
    assert.equal(created.data.order.paymentIntentId, '');
    assert.equal(created.data.payment.redirectUrl, 'https://checkout.stripe.com/c/pay/cs_test_mock_1001');

    ctx.cardOrderId = created.data.order._id;
    ctx.cardSessionId = created.data.order.paymentSessionId;
    ctx.cardTotal = created.data.order.total;

    const cart = await api('GET', '/cart', { token: ctx.customerToken });
    assert.equal(cart.data.items.length, 1, 'the cart survives until the payment completes');

    const after = await api('GET', `/products/${ctx.product.slug}`);
    assert.equal(after.data.product.stock, before.data.product.stock - 1, 'stock is reserved while Stripe is open');
  });

  await test('the Checkout Session is built from the order, in EGP', async () => {
    const params = stripeCalls.create;
    assert.equal(params.mode, 'payment');
    assert.deepEqual(params.allowed_payment_method_types, ['card'], 'card is the only payment method on the page');
    assert.equal(params.payment_method_types, undefined, 'the retired parameter is not sent');
    assert.deepEqual(params.wallet_options, { link: { display: 'never' } }, 'Link wallet is switched off');
    assert.equal(params.client_reference_id, ctx.cardOrderId);
    assert.equal(params.metadata.orderId, ctx.cardOrderId);
    assert.equal(params.customer_email, 'omar@example.com');
    assert.match(params.success_url, /\/checkout\/success\?session_id=\{CHECKOUT_SESSION_ID\}$/);
    assert.match(params.cancel_url, /\/checkout\/cancel\?session_id=\{CHECKOUT_SESSION_ID\}$/);
    assert.ok(params.line_items.every((line) => line.price_data.currency === 'egp'));
    const amount = params.line_items.reduce((sum, line) => sum + line.price_data.unit_amount * line.quantity, 0);
    assert.equal(amount, Math.round(ctx.cardTotal * 100), 'Stripe charges exactly the order total');
  });

  await test('a webhook with a bad signature is refused and changes nothing', async () => {
    const event = {
      id: 'evt_test_forged',
      type: 'checkout.session.completed',
      data: {
        object: {
          id: ctx.cardSessionId,
          object: 'checkout.session',
          payment_status: 'paid',
          payment_intent: 'pi_test_forged',
          metadata: { orderId: ctx.cardOrderId },
        },
      },
    };
    const refused = await api('POST', '/payments/webhook', {
      body: event,
      headers: { 'stripe-signature': 't=1,v1=forged' },
    });
    assert.equal(refused.status, 400);
    assert.equal(refused.data.error.code, 'STRIPE_WEBHOOK_INVALID');

    const order = await api('GET', `/orders/${ctx.cardOrderId}`, { token: ctx.customerToken });
    assert.equal(order.data.order.paymentStatus, 'pending');
    assert.equal(order.data.order.status, 'pending');
    assert.equal(order.data.order.paymentIntentId, '');
  });

  await test('the webhook marks the card order paid and confirmed', async () => {
    const event = {
      id: 'evt_test_paid',
      type: 'checkout.session.completed',
      data: {
        object: {
          id: ctx.cardSessionId,
          object: 'checkout.session',
          payment_status: 'paid',
          payment_intent: 'pi_test_123',
          metadata: { orderId: ctx.cardOrderId },
        },
      },
    };
    const received = await api('POST', '/payments/webhook', {
      body: event,
      headers: { 'stripe-signature': 't=1,v1=good' },
    });
    assert.equal(received.status, 200);
    assert.equal(received.data.received, true);

    const order = await api('GET', `/orders/${ctx.cardOrderId}`, { token: ctx.customerToken });
    assert.equal(order.data.order.paymentStatus, 'paid');
    assert.equal(order.data.order.status, 'confirmed');
    assert.equal(order.data.order.paymentIntentId, 'pi_test_123');
    assert.ok(order.data.order.paidAt, 'the paid time is recorded');

    const cart = await api('GET', '/cart', { token: ctx.customerToken });
    assert.equal(cart.data.items.length, 0, 'the paid lines leave the cart');
  });

  await test('replaying the paid webhook is harmless', async () => {
    const event = {
      id: 'evt_test_paid',
      type: 'checkout.session.completed',
      data: {
        object: {
          id: ctx.cardSessionId,
          object: 'checkout.session',
          payment_status: 'paid',
          payment_intent: 'pi_test_123',
          metadata: { orderId: ctx.cardOrderId },
        },
      },
    };
    const again = await api('POST', '/payments/webhook', {
      body: event,
      headers: { 'stripe-signature': 't=1,v1=good' },
    });
    assert.equal(again.status, 200);
    const order = await api('GET', `/orders/${ctx.cardOrderId}`, { token: ctx.customerToken });
    assert.equal(order.data.order.paymentStatus, 'paid');
    assert.equal(order.data.order.statusHistory.filter((e) => e.status === 'confirmed').length, 1);
  });

  await test('a paid order cannot be cancelled from the storefront', async () => {
    const { status, data } = await api('POST', `/orders/${ctx.cardOrderId}/cancel`, {
      token: ctx.customerToken,
    });
    assert.equal(status, 400);
    assert.equal(data.error.code, 'ORDER_ALREADY_PAID');
  });

  await test('a delivered order can be returned, once', async () => {
    await api('POST', '/cart/items', {
      token: ctx.customerToken,
      body: { productId: ctx.product._id, quantity: 1 },
    });
    const created = await api('POST', '/orders', {
      token: ctx.customerToken,
      body: { addressId: ctx.addressId, paymentMethod: 'cod' },
    });
    const orderId = created.data.order._id;

    const tooEarly = await api('POST', `/orders/${orderId}/returns`, {
      token: ctx.customerToken,
      body: { reason: 'Changed my mind' },
    });
    assert.equal(tooEarly.status, 400, 'only a delivered order can be returned');

    await api('PATCH', `/admin/orders/${orderId}/status`, {
      token: ctx.adminToken,
      body: { status: 'confirmed' },
    });
    await api('PATCH', `/admin/orders/${orderId}/status`, {
      token: ctx.adminToken,
      body: { status: 'delivered' },
    });

    const asked = await api('POST', `/orders/${orderId}/returns`, {
      token: ctx.customerToken,
      body: { reason: 'The lamp arrived scratched' },
    });
    assert.equal(asked.status, 201);
    assert.equal(asked.data.return.status, 'requested');
    assert.equal(asked.data.return.items.length, 1);

    const twice = await api('POST', `/orders/${orderId}/returns`, {
      token: ctx.customerToken,
      body: { reason: 'Again' },
    });
    assert.equal(twice.status, 409, 'one open return per order');

    const mine = await api('GET', '/returns', { token: ctx.customerToken });
    assert.equal(mine.status, 200);
    assert.ok(mine.data.items.some((r) => r.orderNumber === created.data.order.orderNumber));

    const approved = await api('PATCH', `/admin/returns/${asked.data.return.id}`, {
      token: ctx.adminToken,
      body: { status: 'approved', adminNote: 'Send it back with the courier' },
    });
    assert.equal(approved.status, 200);
    assert.equal(approved.data.return.status, 'approved');
  });

  await test('the newsletter issues a single-use 10% code and emails it', async () => {
    const first = await api('POST', '/newsletter', { body: { email: 'news@example.com' } });
    assert.equal(first.status, 201);
    assert.match(first.data.code, /^NEXORA10-[A-Z0-9]{6}$/);
    assert.equal(first.data.percent, 10);
    const mail = mailer.lastTo('news@example.com');
    assert.ok(mail, 'the code is emailed');
    assert.match(mail.text, new RegExp(first.data.code));

    // Asking again hands back the same code rather than minting a new one.
    const again = await api('POST', '/newsletter', { body: { email: 'news@example.com' } });
    assert.equal(again.data.code, first.data.code);

    ctx.couponCode = first.data.code;
  });

  await test('a coupon is checked, applied to an order and then burned', async () => {
    const check = await api('GET', `/coupons/${ctx.couponCode}`);
    assert.equal(check.status, 200);
    assert.equal(check.data.percent, 10);

    await api('POST', '/cart/items', {
      token: ctx.customerToken,
      body: { productId: ctx.product._id, quantity: 1 },
    });
    const created = await api('POST', '/orders', {
      token: ctx.customerToken,
      body: { addressId: ctx.addressId, paymentMethod: 'cod', couponCode: ctx.couponCode },
    });
    assert.equal(created.status, 201);
    const order = created.data.order;
    assert.equal(order.couponCode, ctx.couponCode);
    assert.ok(order.discount > 0, 'the discount is on the order');
    assert.equal(
      Math.round((order.grossSubtotal - order.discount) * 100) / 100,
      order.subtotal,
      'subtotal is the price after the discount'
    );
    assert.equal(
      Math.round((order.subtotal + order.shippingFee) * 100) / 100,
      order.total,
      'the total adds up'
    );

    // A used code cannot be used twice.
    await api('POST', '/cart/items', {
      token: ctx.customerToken,
      body: { productId: ctx.product._id, quantity: 1 },
    });
    const reused = await api('POST', '/orders', {
      token: ctx.customerToken,
      body: { addressId: ctx.addressId, paymentMethod: 'cod', couponCode: ctx.couponCode },
    });
    assert.equal(reused.status, 400);
    assert.equal(reused.data.error.code, 'COUPON_INVALID');
  });

  await test('a cash order emails the buyer a confirmation', async () => {
    await api('POST', '/cart/items', {
      token: ctx.customerToken,
      body: { productId: ctx.product._id, quantity: 1 },
    });
    const { status } = await api('POST', '/orders', {
      token: ctx.customerToken,
      body: { addressId: ctx.addressId, paymentMethod: 'cod' },
    });
    assert.equal(status, 201);
    const mail = mailer.lastTo('omar@example.com');
    assert.ok(mail, 'the buyer got a message');
    assert.match(mail.subject, /order ORD-\d{8}-[A-Z0-9]+ is confirmed/i);
    assert.match(mail.text, /Cash on delivery/);
  });

  await test('a paid card order is refunded through Stripe when admin cancels it', async () => {
    stripeCalls.refund = null;
    const { status, data } = await api('PATCH', `/admin/orders/${ctx.cardOrderId}/status`, {
      token: ctx.adminToken,
      body: { status: 'cancelled', note: 'Customer changed their mind' },
    });
    assert.equal(status, 200);
    assert.equal(data.order.status, 'cancelled');
    assert.equal(data.order.paymentStatus, 'refunded', 'the money is marked returned');
    assert.ok(stripeCalls.refund, 'Stripe was asked for a refund');
    assert.equal(stripeCalls.refund.payment_intent, 'pi_test_123', 'the refund targets the paid intent');
    const history = data.order.statusHistory.map((entry) => entry.note || '').join(' ');
    assert.match(history, /Refunded through Stripe/, 'the history says what really happened');
  });

  await test('an unpaid card order stays unpaid', async () => {
    await api('POST', '/cart/items', {
      token: ctx.customerToken,
      body: { productId: ctx.product._id, quantity: 1 },
    });
    const created = await api('POST', '/orders', {
      token: ctx.customerToken,
      body: { addressId: ctx.addressId, paymentMethod: 'card' },
    });
    assert.equal(created.status, 201);
    ctx.unpaidCardId = created.data.order._id;
    ctx.unpaidSessionId = created.data.order.paymentSessionId;

    const detail = await api('GET', `/orders/${ctx.unpaidCardId}`, { token: ctx.customerToken });
    assert.equal(detail.data.order.paymentStatus, 'pending');
    assert.equal(detail.data.order.status, 'pending');
    assert.equal(detail.data.order.paymentIntentId, '');
  });

  await test('the success page confirms an order Stripe says is paid', async () => {
    const { status, data } = await api(
      'GET',
      `/payments/stripe/success?session_id=${ctx.unpaidSessionId}`,
      { token: ctx.customerToken }
    );
    assert.equal(status, 200);
    assert.equal(data.order.paymentStatus, 'paid');
    assert.equal(data.order.status, 'confirmed');
    assert.equal(data.order.paymentIntentId, 'pi_test_retrieved');
  });

  await test('the cancel page releases the order and its stock', async () => {
    await api('POST', '/cart/items', {
      token: ctx.customerToken,
      body: { productId: ctx.product._id, quantity: 1 },
    });
    const before = await api('GET', `/products/${ctx.product.slug}`);
    const created = await api('POST', '/orders', {
      token: ctx.customerToken,
      body: { addressId: ctx.addressId, paymentMethod: 'card' },
    });
    const reserved = await api('GET', `/products/${ctx.product.slug}`);
    assert.equal(reserved.data.product.stock, before.data.product.stock - 1);

    const cancelled = await api(
      'GET',
      `/payments/stripe/cancel?session_id=${created.data.order.paymentSessionId}`,
      { token: ctx.customerToken }
    );
    assert.equal(cancelled.status, 200);
    assert.equal(cancelled.data.order.status, 'cancelled');
    assert.equal(cancelled.data.order.paymentStatus, 'pending', 'a cancelled session takes no money');

    const after = await api('GET', `/products/${ctx.product.slug}`);
    assert.equal(after.data.product.stock, before.data.product.stock, 'the stock comes back');
    const cart = await api('GET', '/cart', { token: ctx.customerToken });
    assert.equal(cart.data.items.length, 1, 'the cart is still there for another try');
  });

  section('Reviews');
  await test('a review is created and updates the product rating', async () => {
    const { status } = await api('POST', `/products/${ctx.product._id}/reviews`, {
      token: ctx.customerToken,
      body: { rating: 5, title: 'Lovely plates', comment: 'Good weight, packed well.' },
    });
    assert.equal(status, 201);

    const detail = await api('GET', `/products/${ctx.product.slug}`);
    assert.equal(detail.data.product.ratingCount, 1);
    assert.equal(detail.data.product.ratingAverage, 5);

    const reviews = await api('GET', `/products/${ctx.product.slug}/reviews`);
    assert.equal(reviews.data.items.length, 1);
    assert.equal(reviews.data.items[0].user.name, 'Omar A. Adel');
    assert.equal(reviews.data.summary[5], 1);
  });

  await test('reviewing again edits the same review', async () => {
    const { status } = await api('POST', `/products/${ctx.product._id}/reviews`, {
      token: ctx.customerToken,
      body: { rating: 4, title: 'Still good', comment: 'One plate had a small mark.' },
    });
    assert.equal(status, 200);
    const detail = await api('GET', `/products/${ctx.product.slug}`);
    assert.equal(detail.data.product.ratingCount, 1);
    assert.equal(detail.data.product.ratingAverage, 4);
  });

  await test('rating outside 1-5 is rejected', async () => {
    const { status } = await api('POST', `/products/${ctx.product._id}/reviews`, {
      token: ctx.customerToken,
      body: { rating: 9 },
    });
    assert.equal(status, 422);
  });

  section('Admin');
  await test('admin stats return real numbers', async () => {
    const { status, data } = await api('GET', '/admin/stats', { token: ctx.adminToken });
    assert.equal(status, 200);
    assert.equal(data.stats.products, 26);
    assert.ok(data.stats.orders >= 2);
    assert.ok(data.stats.customers >= 3);
    assert.ok(data.stats.revenue > 0);
    assert.ok(data.stats.averageOrderValue > 0);
    assert.ok(Array.isArray(data.recentOrders));
    assert.equal(data.revenueSeries.length, 14);
    assert.ok(data.statusBreakdown.some((row) => row.status === 'delivered'));
    assert.ok(Array.isArray(data.topProducts));
  });

  await test('customer token cannot reach admin endpoints', async () => {
    const { status } = await api('GET', '/admin/stats', { token: ctx.customerToken });
    assert.equal(status, 403);
    const anonymous = await api('GET', '/admin/products');
    assert.equal(anonymous.status, 401);
  });

  await test('admin can create, edit and delete a product', async () => {
    const categories = await api('GET', '/categories');
    const categoryId = categories.data.items[0]._id;

    const created = await api('POST', '/admin/products', {
      token: ctx.adminToken,
      body: {
        name: 'Test Linen Napkins',
        description: 'A set of four napkins used by the integration test.',
        category: categoryId,
        price: 250,
        stock: 5,
      },
    });
    assert.equal(created.status, 201);
    ctx.createdProductId = created.data.product._id;
    ctx.createdProductSlug = created.data.product.slug;

    const updated = await api('PATCH', `/admin/products/${ctx.createdProductId}`, {
      token: ctx.adminToken,
      body: { price: 300, stock: 8 },
    });
    assert.equal(updated.status, 200);
    assert.equal(updated.data.product.price, 300);

    const visible = await api('GET', `/products/${ctx.createdProductSlug}`);
    assert.equal(visible.status, 200);
    assert.equal(visible.data.product.stock, 8);

    const removed = await api('DELETE', `/admin/products/${ctx.createdProductId}`, {
      token: ctx.adminToken,
    });
    assert.equal(removed.status, 200);
    const gone = await api('GET', `/products/${ctx.createdProductSlug}`);
    assert.equal(gone.status, 404);
  });

  await test('admin product validation rejects a bad category', async () => {
    const { status } = await api('POST', '/admin/products', {
      token: ctx.adminToken,
      body: {
        name: 'Bad Category Product',
        description: 'Should not be created at all.',
        category: '507f1f77bcf86cd799439011',
        price: 100,
        stock: 1,
      },
    });
    assert.equal(status, 400);
  });

  await test('admin can manage categories', async () => {
    const created = await api('POST', '/admin/categories', {
      token: ctx.adminToken,
      body: { name: 'Garden', description: 'Outdoor bits' },
    });
    assert.equal(created.status, 201);
    const id = created.data.category._id;

    const renamed = await api('PATCH', `/admin/categories/${id}`, {
      token: ctx.adminToken,
      body: { name: 'Garden & Balcony' },
    });
    assert.equal(renamed.status, 200);
    assert.equal(renamed.data.category.slug, 'garden-balcony');

    const removed = await api('DELETE', `/admin/categories/${id}`, { token: ctx.adminToken });
    assert.equal(removed.status, 200);

    const categories = await api('GET', '/admin/categories', { token: ctx.adminToken });
    const used = categories.data.items.find((c) => c.productCount > 0);
    const blocked = await api('DELETE', `/admin/categories/${used._id}`, { token: ctx.adminToken });
    assert.equal(blocked.status, 409);
  });

  await test('admin can list orders and move an order through statuses', async () => {
    const list = await api('GET', '/admin/orders?status=all', { token: ctx.adminToken });
    assert.equal(list.status, 200);
    assert.ok(list.data.items.length >= 2);

    const shipped = await api('PATCH', `/admin/orders/${ctx.orderId}/status`, {
      token: ctx.adminToken,
      body: { status: 'shipped', note: 'Handed to courier' },
    });
    assert.equal(shipped.status, 200);
    assert.equal(shipped.data.order.status, 'shipped');

    const delivered = await api('PATCH', `/admin/orders/${ctx.orderId}/status`, {
      token: ctx.adminToken,
      body: { status: 'delivered' },
    });
    assert.equal(delivered.data.order.status, 'delivered');
    assert.equal(delivered.data.order.paymentStatus, 'paid', 'COD is paid on delivery');
    assert.ok(delivered.data.order.statusHistory.length >= 3);
  });

  await test('admin can search orders by customer name', async () => {
    const { data } = await api('GET', '/admin/orders?q=Omar', { token: ctx.adminToken });
    assert.ok(data.items.some((o) => o.orderNumber === ctx.orderNumber));
  });

  await test('admin customer list shows spend per customer', async () => {
    const { status, data } = await api('GET', '/admin/customers', { token: ctx.adminToken });
    assert.equal(status, 200);
    const omar = data.items.find((c) => c.email === 'omar@example.com');
    assert.ok(omar);
    assert.ok(omar.orderCount >= 2);
    assert.ok(omar.totalSpent >= 1500);
    assert.equal(omar.passwordHash, undefined);
  });

  await test('the admin lists carry the Arabic name', async () => {
    const customers = await api('GET', '/admin/customers', { token: ctx.adminToken });
    const omar = customers.data.items.find((c) => c.email === 'omar@example.com');
    assert.equal(omar.nameAr, 'عمر عادل', 'the customer row carries it');

    const orders = await api('GET', '/admin/orders?status=all', { token: ctx.adminToken });
    const withUser = orders.data.items.find((o) => o._id === ctx.orderId);
    assert.ok(withUser, 'the order is in the list');
    assert.equal(withUser.user.nameAr, 'عمر عادل', 'the order carries it too');

    const detail = await api('GET', `/admin/orders/${ctx.orderId}`, { token: ctx.adminToken });
    assert.equal(detail.data.order.user.nameAr, 'عمر عادل');
  });

  await test('admin can delete a customer and everything that belongs to them', async () => {
    const Order = require('../src/models/Order');
    const Review = require('../src/models/Review');
    const Cart = require('../src/models/Cart');

    const account = await registerAndConfirm('Deletable Customer', 'delete.me@example.com', 'Passw0rd123');
    const token = account.token;
    const userId = account.user._id;

    const address = await api('POST', '/users/me/addresses', {
      token,
      body: {
        fullName: 'Deletable Customer',
        phone: '01000000000',
        street: '1 Test Street',
        city: 'Cairo',
        country: 'Egypt',
      },
    });
    const addressId = address.data.addresses[0]._id;

    await api('POST', '/cart/items', { token, body: { productId: ctx.product._id, quantity: 1 } });
    await api('POST', `/products/${ctx.product._id}/reviews`, {
      token,
      body: { rating: 3, comment: 'Leaving with the account.' },
    });
    const order = await api('POST', '/orders', { token, body: { addressId } });
    assert.equal(order.status, 201, JSON.stringify(order.data));
    // Checkout empties the cart, so put a line back to prove the cart goes too.
    await api('POST', '/cart/items', { token, body: { productId: ctx.product._id, quantity: 1 } });

    const productBefore = await api('GET', `/products/${ctx.product.slug}`);
    const ratingsBefore = productBefore.data.product.ratingCount;
    const statsBefore = await api('GET', '/admin/stats', { token: ctx.adminToken });

    // Permission: a customer cannot reach the endpoint, an anonymous caller neither.
    const asCustomer = await api('DELETE', `/admin/customers/${userId}`, { token });
    assert.equal(asCustomer.status, 403);
    const anonymous = await api('DELETE', `/admin/customers/${userId}`);
    assert.equal(anonymous.status, 401);

    // Guards: never your own account, never another admin.
    const me = await api('GET', '/auth/me', { token: ctx.adminToken });
    const self = await api('DELETE', `/admin/customers/${me.data.user._id}`, { token: ctx.adminToken });
    assert.equal(self.status, 400);
    assert.equal(self.data.error.code, 'CANNOT_DELETE_SELF');

    const secondAdmin = await registerAndConfirm('Second Admin', 'admin2@example.com', 'Passw0rd123');
    await User.updateOne({ _id: secondAdmin.user._id }, { role: 'admin' });
    const onAdmin = await api('DELETE', `/admin/customers/${secondAdmin.user._id}`, {
      token: ctx.adminToken,
    });
    assert.equal(onAdmin.status, 400);
    assert.equal(onAdmin.data.error.code, 'CANNOT_DELETE_ADMIN');
    await User.deleteOne({ _id: secondAdmin.user._id });

    // The list carries the counts the confirm dialog states.
    const list = await api('GET', '/admin/customers?q=delete.me', { token: ctx.adminToken });
    const row = list.data.items.find((c) => c.email === 'delete.me@example.com');
    assert.ok(row, 'the customer is in the list');
    assert.equal(row.orderCount, 1);
    assert.equal(row.reviewCount, 1);
    assert.equal(row.cartItems, 1);

    const deleted = await api('DELETE', `/admin/customers/${userId}`, { token: ctx.adminToken });
    assert.equal(deleted.status, 200, JSON.stringify(deleted.data));
    assert.deepEqual(
      {
        orders: deleted.data.removed.orders,
        orderItems: deleted.data.removed.orderItems,
        reviews: deleted.data.removed.reviews,
        cartItems: deleted.data.removed.cartItems,
        wishlistItems: deleted.data.removed.wishlistItems,
        addresses: deleted.data.removed.addresses,
      },
      { orders: 1, orderItems: 1, reviews: 1, cartItems: 1, wishlistItems: 0, addresses: 1 }
    );
    assert.ok(deleted.data.removed.tokens >= 1, 'the signup token rows go too');

    // Nothing is left behind.
    assert.equal(await User.countDocuments({ email: 'delete.me@example.com' }), 0);
    assert.equal(await Order.countDocuments({ user: userId }), 0);
    assert.equal(await Review.countDocuments({ user: userId }), 0);
    assert.equal(await Cart.countDocuments({ user: userId }), 0);
    assert.equal(await AuthToken.countDocuments({ user: userId }), 0);

    // The dashboard figures follow the database.
    const statsAfter = await api('GET', '/admin/stats', { token: ctx.adminToken });
    assert.equal(statsAfter.data.stats.customers, statsBefore.data.stats.customers - 1);
    assert.equal(statsAfter.data.stats.orders, statsBefore.data.stats.orders - 1);

    // The old session is dead and the address is free to register again.
    const dead = await api('GET', '/auth/me', { token });
    assert.equal(dead.status, 401);
    const again = await api('POST', '/auth/register', {
      body: { name: 'Someone New', email: 'delete.me@example.com', password: 'Passw0rd123' },
    });
    assert.ok([200, 201].includes(again.status), 'the email can register again');

    // The product rating no longer counts the deleted review.
    const productAfter = await api('GET', `/products/${ctx.product.slug}`);
    assert.equal(productAfter.data.product.ratingCount, ratingsBefore - 1);

    // Deleting an unknown id is a clean 404, a malformed one a 422.
    const missing = await api('DELETE', '/admin/customers/507f1f77bcf86cd799439011', { token: ctx.adminToken });
    assert.equal(missing.status, 404);
    const malformed = await api('DELETE', '/admin/customers/not-an-id', { token: ctx.adminToken });
    assert.equal(malformed.status, 422);
  });

  await test('a customer can close their own account, with the password', async () => {
    const Order = require('../src/models/Order');
    const Review = require('../src/models/Review');
    const Cart = require('../src/models/Cart');

    const account = await registerAndConfirm('Closing Customer', 'close.me@example.com', 'Passw0rd123');
    const token = account.token;
    const userId = account.user._id;

    const address = await api('POST', '/users/me/addresses', {
      token,
      body: { fullName: 'Closing Customer', phone: '01111111111', street: '5 Close Street', city: 'Cairo' },
    });
    await api('POST', '/cart/items', { token, body: { productId: ctx.product._id, quantity: 1 } });
    await api('POST', `/products/${ctx.product._id}/reviews`, { token, body: { rating: 5, comment: 'On my way out.' } });
    await api('POST', `/wishlist/${ctx.product._id}`, { token });
    const order = await api('POST', '/orders', {
      token,
      body: { addressId: address.data.addresses[0]._id },
    });
    assert.equal(order.status, 201, JSON.stringify(order.data));

    const summary = await api('GET', '/auth/me/deletion-summary', { token });
    assert.equal(summary.status, 200);
    assert.equal(summary.data.summary.orders, 1);
    assert.equal(summary.data.summary.reviews, 1);
    assert.equal(summary.data.summary.wishlistItems, 1);
    assert.equal(summary.data.summary.addresses, 1);

    // No password, then a wrong one: refused, and the account is untouched.
    const noPassword = await api('DELETE', '/auth/me', { token, body: {} });
    assert.equal(noPassword.status, 400);
    assert.equal(noPassword.data.error.code, 'PASSWORD_REQUIRED');

    const wrong = await api('DELETE', '/auth/me', { token, body: { password: 'not-it' } });
    assert.equal(wrong.status, 400);
    assert.equal(wrong.data.error.code, 'PASSWORD_INCORRECT');
    const stillThere = await api('GET', '/auth/me', { token });
    assert.equal(stillThere.status, 200, 'a wrong password changes nothing');

    const deleted = await api('DELETE', '/auth/me', { token, body: { password: 'Passw0rd123' } });
    assert.equal(deleted.status, 200, JSON.stringify(deleted.data));
    assert.equal(deleted.data.removed.orders, 1);
    assert.equal(deleted.data.removed.reviews, 1);

    assert.equal(await User.countDocuments({ email: 'close.me@example.com' }), 0);
    assert.equal(await Order.countDocuments({ user: userId }), 0);
    assert.equal(await Review.countDocuments({ user: userId }), 0);
    assert.equal(await Cart.countDocuments({ user: userId }), 0);

    const dead = await api('GET', '/auth/me', { token });
    assert.equal(dead.status, 401);

    const again = await api('POST', '/auth/register', {
      body: { name: 'Back Again', email: 'close.me@example.com', password: 'Passw0rd123' },
    });
    assert.ok([200, 201].includes(again.status), 'the email is free to register again');
  });

  await test('an admin cannot delete their own account from the storefront', async () => {
    const res = await api('DELETE', '/auth/me', { token: ctx.adminToken, body: { password: 'Admin123!' } });
    assert.equal(res.status, 400);
    assert.equal(res.data.error.code, 'ADMIN_SELF_DELETE_BLOCKED');
    const me = await api('GET', '/auth/me', { token: ctx.adminToken });
    assert.equal(me.status, 200, 'the admin is still signed in');
  });

  await test('the deletion summary and self-delete need a session', async () => {
    const summary = await api('GET', '/auth/me/deletion-summary');
    assert.equal(summary.status, 401);
    const deleted = await api('DELETE', '/auth/me', { body: { password: 'x' } });
    assert.equal(deleted.status, 401);
  });

  section('Image upload');
  await test('admin can upload a product image and it is served back', async () => {
    const form = new FormData();
    form.append('image', new Blob([PNG_1PX], { type: 'image/png' }), 'test.png');
    const uploaded = await api('POST', '/admin/uploads', { token: ctx.adminToken, form });
    assert.equal(uploaded.status, 201);
    assert.ok(uploaded.data.url.startsWith('/api/files/'), 'the image is stored in the database');

    const file = await fetch(origin + uploaded.data.url);
    assert.equal(file.status, 200);
    assert.match(file.headers.get('content-type'), /image\/png/);
    const served = Buffer.from(await file.arrayBuffer());
    assert.deepEqual(
      [...served.subarray(0, 8)],
      [...PNG_1PX.subarray(0, 8)],
      'the raw image bytes are served, not base64 text'
    );
  });

  await test('non-image uploads are rejected', async () => {
    const form = new FormData();
    form.append('image', new Blob(['not an image'], { type: 'text/plain' }), 'notes.txt');
    const { status } = await api('POST', '/admin/uploads', { token: ctx.adminToken, form });
    assert.equal(status, 400);
  });

  await test('a customer can upload a profile picture', async () => {
    const form = new FormData();
    form.append('avatar', new Blob([PNG_1PX], { type: 'image/png' }), 'me.png');
    const { status, data } = await api('POST', '/auth/me/avatar', { token: ctx.customerToken, form });
    assert.equal(status, 200);
    assert.ok(data.user.avatarUrl.startsWith('/api/files/'), 'the picture is stored in the database');
    const served = await fetch(origin + data.user.avatarUrl);
    assert.equal(served.status, 200, 'the picture is served back');
    const me = await api('GET', '/auth/me', { token: ctx.customerToken });
    assert.equal(me.data.user.avatarUrl, data.user.avatarUrl);
    ctx.avatarUrl = data.user.avatarUrl;
  });

  await test('a second upload replaces the first', async () => {
    const form = new FormData();
    form.append('avatar', new Blob([PNG_1PX], { type: 'image/png' }), 'me2.png');
    const { status, data } = await api('POST', '/auth/me/avatar', { token: ctx.customerToken, form });
    assert.equal(status, 200);
    assert.notEqual(data.user.avatarUrl, ctx.avatarUrl);
  });

  await test('avatar upload rejects a non-image', async () => {
    const form = new FormData();
    form.append('avatar', new Blob(['not an image'], { type: 'text/plain' }), 'note.txt');
    const { status } = await api('POST', '/auth/me/avatar', { token: ctx.customerToken, form });
    assert.equal(status, 400);
  });

  await test('avatar upload needs a signed-in user', async () => {
    const form = new FormData();
    form.append('avatar', new Blob([PNG_1PX], { type: 'image/png' }), 'me.png');
    const { status } = await api('POST', '/auth/me/avatar', { form });
    assert.equal(status, 401);
  });

  await test('customer cannot upload images', async () => {
    const form = new FormData();
    form.append('image', new Blob([PNG_1PX], { type: 'image/png' }), 'test.png');
    const { status } = await api('POST', '/admin/uploads', { token: ctx.customerToken, form });
    assert.equal(status, 403);
  });

  section('Errors and security');
  await test('unknown route returns a JSON 404', async () => {
    const { status, data } = await api('GET', '/nope');
    assert.equal(status, 404);
    assert.ok(data.error.message.includes('Route not found'));
  });

  await test('invalid id format is rejected, not a crash', async () => {
    const { status } = await api('GET', '/orders/not-an-id', { token: ctx.customerToken });
    assert.equal(status, 422);
  });

  await test('tampered token is rejected', async () => {
    const { status } = await api('GET', '/auth/me', { token: `${ctx.customerToken}x` });
    assert.equal(status, 401);
  });

  await test('password change works and old password stops working', async () => {
    const changed = await api('PATCH', '/auth/password', {
      token: ctx.customerToken,
      body: { currentPassword: 'Passw0rd123', newPassword: 'NewPassw0rd1' },
    });
    assert.equal(changed.status, 200);

    const oldLogin = await api('POST', '/auth/login', {
      body: { email: 'omar@example.com', password: 'Passw0rd123' },
    });
    assert.equal(oldLogin.status, 401);

    const newLogin = await api('POST', '/auth/login', {
      body: { email: 'omar@example.com', password: 'NewPassw0rd1' },
    });
    assert.equal(newLogin.status, 200);
  });

  server.close();
  await mongoose.disconnect();
  await mongod.stop();

  console.log(`\n${passed} passed, ${failures.length} failed`);
  if (failures.length) {
    console.log('\nFailures:');
    failures.forEach((f) => console.log(` - ${f.name}: ${f.error.stack.split('\n').slice(0, 3).join(' | ')}`));
    process.exit(1);
  }
  process.exit(0);
}

main().catch((error) => {
  console.error('\nTest run crashed:', error);
  process.exit(1);
});
