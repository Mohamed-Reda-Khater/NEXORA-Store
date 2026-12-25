'use strict';

const mongoose = require('mongoose');

/**
 * One message sent through the "Contact us" form.
 *
 * The row is written before the email is attempted, so a broken SMTP account
 * never loses a visitor's message: it stays here with status "failed" and the
 * API tells the page that delivery did not happen.
 */
const CONTACT_STATUSES = ['pending', 'sent', 'failed'];

const contactMessageSchema = new mongoose.Schema(
  {
    /** Short code shown to the visitor: CM-7K2Q4X. */
    reference: { type: String, unique: true, index: true },
    name: { type: String, required: true, trim: true, maxlength: 80 },
    email: { type: String, required: true, lowercase: true, trim: true, maxlength: 160 },
    phone: { type: String, trim: true, maxlength: 30, default: '' },
    subject: { type: String, trim: true, maxlength: 120, default: '' },
    message: { type: String, required: true, trim: true, maxlength: 4000 },
    /** "ar" or "en": the language the visitor was reading when they wrote. */
    language: { type: String, enum: ['ar', 'en'], default: 'en' },
    status: { type: String, enum: CONTACT_STATUSES, default: 'pending', index: true },
    /** Why the email did not go out, kept for the shop owner to look at. */
    mailError: { type: String, default: '' },
    sentAt: { type: Date, default: null },
    ip: { type: String, default: '' },
    userAgent: { type: String, default: '', maxlength: 300 },
  },
  { timestamps: true }
);

contactMessageSchema.pre('validate', function setReference(next) {
  if (!this.reference) {
    const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let code = '';
    for (let i = 0; i < 6; i += 1) code += alphabet[Math.floor(Math.random() * alphabet.length)];
    this.reference = `CM-${code}`;
  }
  next();
});

module.exports = mongoose.model('ContactMessage', contactMessageSchema);
module.exports.CONTACT_STATUSES = CONTACT_STATUSES;
