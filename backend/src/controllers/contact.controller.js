'use strict';

const env = require('../config/env');
const ContactMessage = require('../models/ContactMessage');
const mailer = require('../services/mailer');
const templates = require('../services/mailTemplates');
const asyncHandler = require('../utils/asyncHandler');

/** The address in MAIL_FROM, used when neither CONTACT_EMAIL nor ADMIN_EMAIL is set. */
function mailFromAddress() {
  const match = String(env.mailFrom).match(/<([^>]+)>/);
  return (match ? match[1] : String(env.mailFrom)).trim();
}

/** Where a contact message goes: CONTACT_EMAIL first, then ADMIN_EMAIL, then MAIL_FROM. */
function recipient() {
  return (env.contactEmail || env.adminEmail || mailFromAddress()).trim();
}

// POST /api/contact
const submit = asyncHandler(async (req, res) => {
  const { name, email, phone, subject = '', message, company = '', language = 'en' } = req.body;

  // Honeypot: answered exactly like a real message so a bot learns nothing,
  // but nothing is stored and no mail is sent.
  if (String(company).trim() !== '') {
    return res.status(201).json({ delivered: true, reference: null });
  }

  // Saved first: from here on the message is safe whatever happens to the mail.
  const row = await ContactMessage.create({
    name,
    email,
    phone,
    subject: subject || '',
    message,
    language: language === 'ar' ? 'ar' : 'en',
    ip: req.ip || '',
    userAgent: String(req.get('user-agent') || '').slice(0, 300),
  });

  const to = recipient();
  try {
    if (!to) throw new Error('No recipient address: set CONTACT_EMAIL or ADMIN_EMAIL');
    await mailer.send({
      to,
      replyTo: email,
      ...templates.contactMessage({
        name,
        email,
        phone,
        subject,
        message,
        reference: row.reference,
        receivedAt: row.createdAt,
        language,
      }),
    });
    row.status = 'sent';
    row.sentAt = new Date();
    await row.save();
    return res.status(201).json({ delivered: true, reference: row.reference });
  } catch (error) {
    row.status = 'failed';
    row.mailError = String(error.message || error).slice(0, 300);
    await row.save();
    console.error(`[contact] ${row.reference} saved but not emailed:`, row.mailError);
    // The message is stored, so the visitor is not asked to write it again.
    return res.status(201).json({ delivered: false, reference: row.reference });
  }
});

module.exports = { submit, recipient };
