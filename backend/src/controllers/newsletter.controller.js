'use strict';

const Subscriber = require('../models/Subscriber');
const coupons = require('../services/coupons');
const mailer = require('../services/mailer');
const templates = require('../services/mailTemplates');
const env = require('../config/env');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function storeUrl() {
  return (env.clientOrigin || 'http://localhost:4200').split(',')[0].trim().replace(/\/+$/, '');
}

// POST /api/newsletter — the footer form. Saves the address and emails a
// single-use 10% code. Asking twice returns the same code instead of a new one.
const subscribe = asyncHandler(async (req, res) => {
  const email = String(req.body.email || '').trim().toLowerCase();
  if (!EMAIL_RE.test(email)) {
    throw ApiError.badRequest('Enter a valid email address', undefined, 'INVALID_EMAIL');
  }

  let subscriber = await Subscriber.findOne({ email });
  let coupon = subscriber?.couponCode ? await coupons.find(subscriber.couponCode) : null;

  if (!coupon || !coupon.isUsable()) {
    coupon = await coupons.issue({ email });
    if (subscriber) {
      subscriber.couponCode = coupon.code;
      await subscriber.save();
    } else {
      subscriber = await Subscriber.create({ email, couponCode: coupon.code });
    }
    // The code only has to be delivered once; a repeat request just shows it again.
    // A failed send is reported, not swallowed: the visitor must not be told the
    // code is on its way when no mail left the server.
    try {
      await mailer.send({
        to: email,
        ...templates.welcomeCouponEmail({ code: coupon.code, percent: coupon.percent, storeUrl: storeUrl() }),
      });
    } catch (error) {
      console.error('[newsletter] coupon mail failed:', error.message);
      throw new ApiError(
        503,
        'We could not send the email right now. Please try again in a moment.',
        undefined,
        'MAIL_SEND_FAILED'
      );
    }
  }

  res.status(201).json({
    code: coupon.code,
    percent: coupon.percent,
    message: 'Your 10% code is on its way to your inbox.',
  });
});

// GET /api/coupons/:code — used by the checkout to show the discount before ordering.
const check = asyncHandler(async (req, res) => {
  const coupon = await coupons.find(req.params.code);
  if (!coupon || !coupon.isUsable()) {
    throw ApiError.badRequest('That code is not valid any more', undefined, 'COUPON_INVALID');
  }
  res.json({ code: coupon.code, percent: coupon.percent });
});

module.exports = { subscribe, check };
