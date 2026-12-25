'use strict';

const env = require('../config/env');

// Single place for money maths so the cart, checkout and orders always agree.
function calculateTotals(items) {
  const subtotal = round(items.reduce((sum, item) => sum + item.price * item.quantity, 0));
  const itemCount = items.reduce((sum, item) => sum + item.quantity, 0);
  const qualifiesForFreeShipping =
    env.freeShippingThreshold > 0 && subtotal >= env.freeShippingThreshold;
  const shippingFee = items.length === 0 || qualifiesForFreeShipping ? 0 : env.shippingFee;

  return {
    subtotal,
    shippingFee,
    total: round(subtotal + shippingFee),
    itemCount,
    freeShippingThreshold: env.freeShippingThreshold,
    currency: env.currency,
  };
}

function round(value) {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

module.exports = { calculateTotals, round };
