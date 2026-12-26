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
  if (env.mailMode === 'api' || process.env.GOOGLE_REFRESH_TOKEN) {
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

/**
 * HTTPS transport. Mailjet's v3.1 send API accepts a verified single sender
 * address, needs no domain, and travels over 443, which no host blocks.
 */
async function sendViaApi({ to, subject, text, html, replyTo }) {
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
