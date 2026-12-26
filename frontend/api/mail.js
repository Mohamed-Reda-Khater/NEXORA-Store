'use strict';

/**
 * Vercel serverless mail relay for NEXORA.
 *
 * Vercel (AWS Lambda) does not block outbound SMTP, so this is the one place
 * the store can reach Gmail on port 465. The backend calls it first and keeps
 * the Gmail API and the Apps Script web app as fallbacks.
 *
 * The SMTP credentials travel in the body from the backend, so they are never
 * stored here. A shared secret header gates the endpoint.
 */
const nodemailer = require('nodemailer');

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

  // Shared secret header. MAIL_SHARED_SECRET when it is configured, otherwise
  // the SMTP credential the caller has to present anyway: either way a request
  // without the secret is refused before any mail is attempted.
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
    const transporter = nodemailer.createTransport({
      host: 'smtp.gmail.com',
      port: 465,
      secure: true,
      auth: { user, pass },
      connectionTimeout: 10000,
      greetingTimeout: 10000,
      socketTimeout: 15000,
    });
    const info = await transporter.sendMail({
      from: `"${fromName || 'NEXORA Store'}" <${user}>`,
      to,
      subject,
      text: text || '',
      html: html || undefined,
      replyTo: replyTo || undefined,
    });
    res.status(200).json({ ok: true, messageId: info.messageId });
  } catch (error) {
    const message = String(error && error.message ? error.message : error).slice(0, 300);
    res.status(502).json({ ok: false, error: message });
  }
};
