'use strict';

const mongoose = require('mongoose');

/**
 * A single-use percentage coupon. The newsletter hands one out; checkout
 * redeems it once. Kept as its own collection so a code can be checked and
 * burned atomically without touching the subscriber record.
 */
const couponSchema = new mongoose.Schema(
  {
    code: { type: String, required: true, unique: true, trim: true, uppercase: true },
    percent: { type: Number, required: true, min: 1, max: 100 },
    email: { type: String, trim: true, lowercase: true, default: '' },
    usedAt: { type: Date, default: null },
    usedOrder: { type: mongoose.Schema.Types.ObjectId, ref: 'Order', default: null },
    expiresAt: { type: Date, default: null },
  },
  { timestamps: true }
);

couponSchema.methods.isUsable = function isUsable() {
  if (this.usedAt) return false;
  if (this.expiresAt && this.expiresAt.getTime() < Date.now()) return false;
  return true;
};

module.exports = mongoose.model('Coupon', couponSchema);
