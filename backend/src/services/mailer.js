'use strict';

/**
 * Three modes, chosen by MAIL_MODE:
 *   api    - HTTPS send through Mailjet's v3.1 API. Nothing touches an SMTP
 *             port, so it works from hosts that block 25/465/587 (Render free).
 *   console - prints the message to the server log and keeps it in an in-memory
 *             outbox. No credentials needed, so every account flow works on a
 *             fresh clone (and the test suite can read the code it sent).
 *   smtp    - real delivery, configured entirely by SMTP_HOST, SMTP_PORT,
 *             SMTP_USER, SMTP_PASS and MAIL_FROM.
 *
 * A send failure is never swallowed: the promise rejects and the caller turns
 * it into an API error, so the client is told the mail did not go out.
 */
const env = require('../config/env');

let transport = null;

/** Last messages sent, newest last. Read by the tests. */
const outbox = [];
const OUTBOX_LIMIT = 50;

function remember(message) {
  outbox.push({ ...message, sentAt: new Date() });
  if (outbox.length > OUTBOX_LIMIT) outbox.shift();
}

function smtpTransport() {
  if (transport) return transport;

  const missing = ['SMTP_HOST', 'SMTP_USER', 'SMTP_PASS'].filter((name) => {
    const key = name.replace('SMTP_', 'smtp').replace('HOST', 'Host').replace('USER', 'User').replace('PASS', 'Pass');
    return !env[key];
  });
  if (missing.length) {
    throw new Error(`MAIL_MODE=smtp but ${missing.join(', ')} is not set`);
  }

  const nodemailer = require('nodemailer');
  transport = nodemailer.createTransport({
    host: env.smtpHost,
    port: env.smtpPort,
    secure: env.smtpSecure,
    auth: { user: env.smtpUser, pass: env.smtpPass },
    // Fail fast: a host that never answers must not leave the visitor staring
    // at "Creating account…". Six seconds to connect, ten overall.
    connectionTimeout: 6000,
    greetingTimeout: 6000,
    socketTimeout: 8000,
  });
  return transport;
}

async function send({ to, subject, text, html, replyTo }) {
  if (env.mailMode === 'console') {
    const quiet = env.nodeEnv === 'test';
    remember({ to, subject, text, replyTo: replyTo || '' });
    if (!quiet) {
      console.log(`[mailer] mode=console to=${to} subject="${subject}"`);
      console.log('[mailer] ---------- message ----------');
      console.log(text);
      console.log('[mailer] ------------------------------');
    }
    return { mode: 'console', delivered: false };
  }

  // A Gmail refresh token in the environment is enough on its own: it means
  // the store sends over HTTPS, which no host blocks, whatever MAIL_MODE says.
  if (env.mailMode === 'api' || process.env.GOOGLE_REFRESH_TOKEN || (await mailTokenFromDb())) {
    return sendViaApi({ to, subject, text, html, replyTo });
  }

  if (env.mailMode !== 'smtp') {
    throw new Error(`Unknown MAIL_MODE "${env.mailMode}". Use "console", "smtp" or "api".`);
  }

  const sendOnce = smtpTransport().sendMail({
    from: env.mailFrom,
    to,
    // A visitor's contact message sets this to their own address, so replying
    // in a mail client answers them and not the shop.
    replyTo: replyTo || undefined,
    subject,
    text,
    html: html || undefined,
  });
  // Backstop for a socket that hangs without firing its own timeout.
  const info = await Promise.race([
    sendOnce,
    new Promise((_, reject) =>
      setTimeout(() => reject(new Error('SMTP send timed out after 10s')), 10000).unref?.()
    ),
  ]);
  remember({ to, subject, text, replyTo: replyTo || '' });
  return { mode: 'smtp', delivered: true, messageId: info.messageId };
}

/** Newest message addressed to one email, used by the tests. */
function lastTo(email) {
  const wanted = String(email).toLowerCase();
  for (let i = outbox.length - 1; i >= 0; i -= 1) {
    if (String(outbox[i].to).toLowerCase() === wanted) return outbox[i];
  }
  return null;
}

function clear() {
  outbox.length = 0;
}

/** "NEXORA <no-reply@nexora.local>" -> { name, email } */
function parseFrom(value) {
  const match = /^\s*(.*?)\s*<([^>]+)>\s*$/.exec(String(value || ''));
  if (match) return { name: match[1] || undefined, email: match[2].trim() };
  return { name: undefined, email: String(value || '').trim() };
}


/** Gmail API: mint an access token from the refresh token, then send. */
async function sendViaGmail({ to, subject, text, html, replyTo }) {
  const clientId = process.env.GOOGLE_CLIENT_ID || env.googleClientId || '';
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET || env.googleClientSecret || '';
  if (!clientId || !clientSecret) {
    throw new Error('MAIL_MODE=api with GOOGLE_REFRESH_TOKEN but the Google client id/secret is missing');
  }

  const tokenResponse = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_id: clientId,
      client_secret: clientSecret,
      refresh_token: await mailTokenFromDb(),
      grant_type: 'refresh_token',
    }).toString(),
    signal: AbortSignal.timeout(10000),
  });
  const tokens = await tokenResponse.json().catch(() => ({}));
  if (!tokenResponse.ok || !tokens.access_token) {
    throw new Error(`Gmail token ${tokenResponse.status}: ${JSON.stringify(tokens).slice(0, 200)}`);
  }

  const from = parseFrom(env.mailFrom);
  const boundary = `nexora-${Date.now().toString(36)}`;
  const headers = [
    `From: ${from.name ? `${from.name} <${from.email}>` : from.email}`,
    `To: ${to}`,
    `Subject: ${subject}`,
    ...(replyTo ? [`Reply-To: ${replyTo}`] : []),
    'MIME-Version: 1.0',
    `Content-Type: multipart/alternative; boundary="${boundary}"`,
  ];
  const parts = [
    `--${boundary}`,
    'Content-Type: text/plain; charset="UTF-8"',
    '',
    text || '',
    `--${boundary}`,
  ];
  if (html) {
    parts.push('Content-Type: text/html; charset="UTF-8"', '', html, `--${boundary}`);
  }
  parts.push('--');
  const raw = `${headers.join('\r\n')}\r\n\r\n${parts.join('\r\n')}`;
  const encoded = Buffer.from(raw, 'utf8').toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

  const response = await fetch('https://gmail.googleapis.com/gmail/v1/users/me/messages/send', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tokens.access_token}` },
    body: JSON.stringify({ raw: encoded }),
    signal: AbortSignal.timeout(15000),
  });
  const body = await response.text();
  if (!response.ok) {
    throw new Error(`Gmail API ${response.status}: ${body.slice(0, 200)}`);
  }
  remember({ to, subject, text, replyTo: replyTo || '' });
  return { mode: 'api', delivered: true };
}

/**
 * HTTPS transport. Mailjet's v3.1 send API accepts a verified single sender
 * address, needs no domain, and travels over 443, which no host blocks.
 */

/** The mail refresh token, from the environment or the settings collection. */
async function mailTokenFromDb() {
  if (process.env.GOOGLE_REFRESH_TOKEN) return process.env.GOOGLE_REFRESH_TOKEN;
  try {
    const Setting = require('../models/Setting');
    const row = await Setting.findOne({ key: 'mail.refreshToken' }).lean();
    return row && row.value ? row.value : '';
  } catch (error) {
    console.error('[mailer] could not read the stored refresh token:', error.message);
    return '';
  }
}

/** The Apps Script web app URL, from the environment or the settings collection. */
async function mailScriptUrl() {
  if (process.env.APPS_SCRIPT_MAIL_URL) return process.env.APPS_SCRIPT_MAIL_URL;
  try {
    const Setting = require('../models/Setting');
    const row = await Setting.findOne({ key: 'mail.scriptUrl' }).lean();
    return row && row.value ? row.value : '';
  } catch (error) {
    console.error('[mailer] could not read the stored web app URL:', error.message);
    return '';
  }
}

/**
 * Apps Script web app. A /exec deployment answers a POST with a 302 to
 * script.googleusercontent.com, and fetch turns a 302 into a GET, which would
 * drop the body, so the redirect is followed by hand with a second POST.
 */
async function sendViaScript(url, { to, subject, text, html, replyTo }) {
  const from = parseFrom(env.mailFrom);
  const payload = JSON.stringify({
    to,
    subject,
    text: text || '',
    html: html || '',
    fromName: from.name || 'NEXORA',
    replyTo: replyTo || from.email || '',
  });

  let target = url;
  let response = null;
  for (let hop = 0; hop < 4; hop += 1) {
    // text/plain keeps Google's front end from rewriting the POST: it still
    // reaches doPost with the JSON in e.postData.contents, and no preflight.
    response = await fetch(target, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: payload,
      redirect: 'manual',
      signal: AbortSignal.timeout(15000),
    });
    const location = response.headers.get('location');
    if (response.status >= 300 && response.status < 400 && location) {
      target = new URL(location, target).toString();
      continue;
    }
    break;
  }

  const body = await response.text();
  if (!response.ok) {
    throw new Error(`Apps Script ${response.status}: ${body.slice(0, 200)}`);
  }
  let parsed = {};
  try {
    parsed = JSON.parse(body);
  } catch (_) {
    parsed = {};
  }
  if (parsed && parsed.ok === false) {
    throw new Error(`Apps Script error: ${String(parsed.error).slice(0, 200)}`);
  }
  remember({ to, subject, text, replyTo: replyTo || '' });
  return { mode: 'script', delivered: true };
}

/** The Vercel mail relay: the only path that can reach Gmail over SMTP. */
function mailFunctionUrl() {
  return process.env.MAIL_FUNCTION_URL || 'https://nexora-store-eg.vercel.app/api/mail';
}

async function sendViaFunction({ to, subject, text, html, replyTo }) {
  const user = env.smtpUser || process.env.SMTP_USER || '';
  const pass = env.smtpPass || process.env.SMTP_PASS || '';
  if (!user || !pass) throw new Error('SMTP_USER / SMTP_PASS are not set');
  // The relay's shared secret. It falls back to the SMTP credential, which is
  // the secret both sides already hold, so no extra environment is needed.
  const secret = process.env.MAIL_SHARED_SECRET || pass;
  const from = parseFrom(env.mailFrom);
  const response = await fetch(mailFunctionUrl(), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-mail-secret': secret },
    body: JSON.stringify({
      to,
      subject,
      text: text || '',
      html: html || '',
      fromName: from.name || 'NEXORA Store',
      replyTo: replyTo || from.email || '',
      user,
      pass,
    }),
    signal: AbortSignal.timeout(20000),
  });
  const body = await response.text();
  if (!response.ok) throw new Error(`mail function ${response.status}: ${body.slice(0, 200)}`);
  remember({ to, subject, text, replyTo: replyTo || '' });
  return { mode: 'function', delivered: true };
}

async function sendViaApi({ to, subject, text, html, replyTo }) {
  // The Vercel function first: Lambda is the only place SMTP is not blocked.
  try {
    return await sendViaFunction({ to, subject, text, html, replyTo });
  } catch (error) {
    console.error('[mailer] Vercel mail function failed:', error.message);
  }

  // Gmail over HTTPS: a refresh token for the store's own mailbox, so nothing
  // touches an SMTP port and no domain has to be verified.
  const refreshToken = await mailTokenFromDb();
  if (refreshToken) {
    try {
      return await sendViaGmail({ to, subject, text, html, replyTo });
    } catch (error) {
      console.error('[mailer] Gmail API path failed:', error.message);
    }
  }

  // Fallback: a Google Apps Script web app under the store's own Google
  // account. It sends with GmailApp from that mailbox, so this side needs no
  // OAuth client and no domain of its own.
  const scriptUrl = await mailScriptUrl();
  if (scriptUrl) {
    try {
      return await sendViaScript(scriptUrl, { to, subject, text, html, replyTo });
    } catch (error) {
      console.error('[mailer] Apps Script web app failed:', error.message);
    }
  }
  const key = process.env.MAILJET_API_KEY || '';
  const secret = process.env.MAILJET_API_SECRET || '';
  if (!key || !secret) {
    throw new Error('MAIL_MODE=api but MAILJET_API_KEY / MAILJET_API_SECRET is not set');
  }

  const from = parseFrom(env.mailFrom);
  const message = {
    From: { Email: from.email, Name: from.name },
    To: [{ Email: to }],
    Subject: subject,
    TextPart: text,
  };
  if (html) message.HTMLPart = html;
  if (replyTo) message.ReplyTo = { Email: replyTo };

  const response = await fetch('https://api.mailjet.com/v3.1/send', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Basic ${Buffer.from(`${key}:${secret}`).toString('base64')}`,
    },
    body: JSON.stringify({ Messages: [message] }),
    signal: AbortSignal.timeout(10000),
  });
  const body = await response.text();
  if (!response.ok) {
    throw new Error(`Mailjet API ${response.status}: ${body.slice(0, 200)}`);
  }
  remember({ to, subject, text, replyTo: replyTo || '' });
  return { mode: 'api', delivered: true };
}

module.exports = { send, mode: () => env.mailMode, outbox, lastTo, clear };
