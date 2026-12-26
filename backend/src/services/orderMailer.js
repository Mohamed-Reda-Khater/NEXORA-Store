'use strict';

const User = require('../models/User');
const mailer = require('./mailer');
const templates = require('./mailTemplates');
const env = require('../config/env');

function storeUrl() {
  return (env.clientOrigin || 'http://localhost:4200').split(',')[0].trim().replace(/\/+$/, '');
}

/**
 * Emails the buyer their order confirmation. Never throws: a mail problem must
 * not fail an order that was already placed and paid for.
 */
async function sendOrderConfirmation(order) {
  try {
    const user = await User.findById(order.user).select('email name').lean();
    if (!user || !user.email) return false;
    const message = templates.orderConfirmationEmail({
      name: user.name,
      order: typeof order.toJSON === 'function' ? order.toJSON() : order,
      storeUrl: storeUrl(),
    });
    await mailer.send({ to: user.email, ...message });
    return true;
  } catch (error) {
    console.error(`[orders] confirmation mail for ${order.orderNumber} failed:`, error.message);
    return false;
  }
}

module.exports = { sendOrderConfirmation };
