'use strict';

/**
 * Vercel serverless mail relay for NEXORA.
 *
 * Vercel (AWS Lambda) does not block outbound SMTP, so this is the one place
 * the store can reach Gmail on port 465. The backend calls it first and keeps
 * the Gmail API and the Apps Script web app as fallbacks.
 *
 * It speaks SMTP itself over Node's built-in tls module, so the function has
 * no dependencies at all. The SMTP credentials travel in the body from the
 * backend and are never stored here. A shared secret header gates it.
 */
const tls = require('tls');

const HOST = 'smtp.gmail.com';
const PORT = 465;

function b64(value) {
  return Buffer.from(String(value), 'utf8').toString('base64');
}

function encodeWord(value) {
  return `=?UTF-8?B?${Buffer.from(String(value), 'utf8').toString('base64')}?=`;
}

function connect() {
  return new Promise((resolve, reject) => {
    const socket = tls.connect({ host: HOST, port: PORT, servername: HOST }, () => resolve(socket));
    socket.setTimeout(20000, () => socket.destroy(new Error('SMTP timeout')));
    socket.once('error', reject);
  });
}

/** Reads SMTP replies until one whose last line starts with the code + space. */
function reader(socket) {
  let buffer = '';
  const waiting = [];
  let failure = null;

  socket.on('data', (chunk) => {
    buffer += chunk.toString('utf8');
    let index = buffer.indexOf('\r\n');
    while (index > -1) {
      const line = buffer.slice(0, index);
      buffer = buffer.slice(index + 2);
      waiting.push(line);
      index = buffer.indexOf('\r\n');
    }
    flush();
  });
  socket.on('error', (error) => {
    failure = error;
    flush();
  });

  function flush() {
    if (!waiting.length) return;
    if (!/^\d{3} /.test(waiting[waiting.length - 1]) && !failure) return;
    const lines = waiting.splice(0, waiting.length);
    const sink = waiting.length;
    void sink;
    const done = pending.shift();
    if (!done) return;
    if (failure) done.reject(failure);
    else done.resolve(lines);
  }

  const pending = [];

  return {
    next() {
      return new Promise((resolve, reject) => {
        pending.push({ resolve, reject });
        flush();
      });
    },
  };
}

async function send({ to, subject, text, html, fromName, replyTo, user, pass }) {
  const socket = await connect();
  const reply = reader(socket);
  const step = async (command, expect) => {
    if (command) socket.write(`${command}\r\n`);
    const lines = await reply.next();
    const code = Number(lines[lines.length - 1].slice(0, 3));
    if (expect && code !== expect) {
      throw new Error(`SMTP ${code}: ${lines.join(' ').slice(0, 200)}`);
    }
    return { code, lines };
  };

  try {
    await step(null, 220);
    await step(`EHLO ${HOST}`, 250);
    await step('AUTH LOGIN', 334);
    await step(b64(user), 334);
    await step(b64(pass), 235);
    await step(`MAIL FROM:<${user}>`, 250);
    await step(`RCPT TO:<${to}>`, 250);
    await step('DATA', 354);

    const boundary = `nexora-${Date.now().toString(36)}`;
    const headers = [
      `From: ${fromName ? `${encodeWord(fromName)} <${user}>` : user}`,
      `To: <${to}>`,
      `Subject: ${encodeWord(subject)}`,
      ...(replyTo ? [`Reply-To: <${replyTo}>`] : []),
      `Date: ${new Date().toUTCString()}`,
      `Message-ID: <${Date.now().toString(36)}.${Math.random().toString(36).slice(2)}@nexora.store>`,
      'MIME-Version: 1.0',
      `Content-Type: multipart/alternative; boundary="${boundary}"`,
    ];

    const parts = [
      `--${boundary}`,
      'Content-Type: text/plain; charset="UTF-8"',
      'Content-Transfer-Encoding: base64',
      '',
      b64(text || ' ').replace(/(.{76})/g, '$1\r\n'),
    ];
    if (html) {
      parts.push(
        `--${boundary}`,
        'Content-Type: text/html; charset="UTF-8"',
        'Content-Transfer-Encoding: base64',
        '',
        b64(html).replace(/(.{76})/g, '$1\r\n')
      );
    }
    parts.push(`--${boundary}--`);

    const message = `${headers.join('\r\n')}\r\n\r\n${parts.join('\r\n')}\r\n.`;
    await step(message, 250);
    socket.write('QUIT\r\n');
    return true;
  } finally {
    socket.end();
  }
}

module.exports = async (req, res) => {
  if (req.method !== 'POST') {
    res.status(405).json({ ok: false, error: 'POST only' });
    return;
  }

  let body = req.body;
  if (typeof body === 'string') {
    try {
      body = JSON.parse(body);
    } catch (_) {
      body = {};
    }
  }

  const { to, subject, text, html, replyTo, fromName, user, pass } = body || {};

  // Shared secret header: MAIL_SHARED_SECRET when configured, otherwise the
  // SMTP credential the caller has to present anyway. No secret, no mail.
  const expected = process.env.MAIL_SHARED_SECRET || '';
  const given = req.headers['x-mail-secret'] || '';
  if (!given || (given !== expected && given !== pass)) {
    res.status(401).json({ ok: false, error: 'unauthorized' });
    return;
  }
  if (!to || !subject || !user || !pass) {
    res.status(400).json({ ok: false, error: 'to, subject, user and pass are required' });
    return;
  }

  try {
    await send({ to, subject, text, html, fromName, replyTo, user, pass });
    res.status(200).json({ ok: true });
  } catch (error) {
    const message = String(error && error.message ? error.message : error).slice(0, 300);
    res.status(502).json({ ok: false, error: message });
  }
};
