'use strict';

const mongoose = require('mongoose');

/** One row per newsletter subscriber, so the same address is not sent two codes. */
const subscriberSchema = new mongoose.Schema(
  {
    email: { type: String, required: true, unique: true, trim: true, lowercase: true },
    couponCode: { type: String, trim: true, uppercase: true, default: '' },
    source: { type: String, trim: true, default: 'footer' },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Subscriber', subscriberSchema);
