'use strict';

const crypto = require('crypto');
const Coupon = require('../models/Coupon');

const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const DEFAULT_PERCENT = 10;
const VALID_DAYS = 90;

function randomCode(prefix = 'NEXORA10') {
  let suffix = '';
  const bytes = crypto.randomBytes(6);
  for (const byte of bytes) suffix += ALPHABET[byte % ALPHABET.length];
  return `${prefix}-${suffix}`;
}

/** Creates a fresh single-use coupon, retrying on the (very unlikely) collision. */
async function issue({ percent = DEFAULT_PERCENT, email = '' } = {}) {
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const code = randomCode();
    try {
      const expiresAt = new Date(Date.now() + VALID_DAYS * 24 * 60 * 60 * 1000);
      return await Coupon.create({ code, percent, email, expiresAt });
    } catch (error) {
      if (error && error.code === 11000) continue;
      throw error;
    }
  }
  throw new Error('Could not generate a coupon code');
}

/** The coupon behind a code, or null when it does not exist. */
function find(code) {
  if (!code) return Promise.resolve(null);
  return Coupon.findOne({ code: String(code).trim().toUpperCase() });
}

/** The discount in money for a subtotal, rounded to the piaster. */
function discountFor(subtotal, percent) {
  return Math.round(subtotal * (percent / 100) * 100) / 100;
}

module.exports = { issue, find, discountFor, DEFAULT_PERCENT };
