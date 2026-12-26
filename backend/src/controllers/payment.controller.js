'use strict';

/**
 * Card payments: the Stripe webhook, plus the two pages the customer comes back
 * to. Cash on delivery never reaches this file.
 */
const mongoose = require('mongoose');
const Order = require('../models/Order');
const { sendOrderConfirmation } = require('../services/orderMailer');
const Cart = require('../models/Cart');
const Product = require('../models/Product');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const stripe = require('../services/payments/stripe.provider');

/** The Stripe PaymentIntent id, whether Stripe sends it expanded or as a string. */
function paymentIntentId(session) {
  const value = session && session.payment_intent;
  if (!value) return '';
  return typeof value === 'string' ? value : value.id || '';
}

function sessionIdOf(session) {
  return (session && session.id) || '';
}

async function findOrderForSession(session) {
  const id = sessionIdOf(session);
  if (id) {
    const bySession = await Order.findOne({ paymentSessionId: id });
    if (bySession) return bySession;
  }

  const candidates = [session.client_reference_id, session.metadata && session.metadata.orderId].filter(Boolean);
  for (const candidate of candidates) {
    if (!mongoose.isValidObjectId(candidate)) continue;
    const order = await Order.findById(candidate);
    if (order) return order;
  }
  return null;
}

/**
 * Takes the ordered products out of the cart. Anything the customer added while
 * the Stripe page was open stays, which is why the whole cart is not cleared.
 */
async function clearOrderedItemsFromCart(order) {
  const productIds = order.items.map((item) => item.product);
  if (productIds.length === 0) return;
  await Cart.updateOne({ user: order.user }, { $pull: { items: { product: { $in: productIds } } } });
}

/**
 * Marks an order paid once Stripe confirms the money. Safe to call twice: the
 * webhook and the success page can both reach it for the same order.
 */
async function markOrderPaid(order, session) {
  const intentId = paymentIntentId(session);

  if (order.paymentStatus === 'paid') {
    if (intentId && order.paymentIntentId !== intentId) {
      order.paymentIntentId = intentId;
      await order.save();
    }
    return order;
  }

  order.paymentStatus = 'paid';
  order.paidAt = new Date();
  if (intentId) order.paymentIntentId = intentId;
  if (order.status === 'pending') {
    order.status = 'confirmed';
    order.statusHistory.push({ status: 'confirmed', at: new Date(), note: 'Paid by card through Stripe' });
  }
  await order.save();
  await clearOrderedItemsFromCart(order);
  // The card payment is the confirmation point for these orders.
  await sendOrderConfirmation(order);
  return order;
}

/**
 * A cancelled or expired session leaves the order unpaid: it is cancelled and
 * its reserved stock goes back on the shelf, so nothing is held for a payment
 * that never happened.
 */
async function releaseOrder(order, note) {
  if (order.paymentStatus === 'paid') return order;
  if (order.status === 'cancelled') return order;
  if (!['pending', 'confirmed'].includes(order.status)) return order;

  order.status = 'cancelled';
  order.statusHistory.push({ status: 'cancelled', at: new Date(), note });
  await order.save();

  await Promise.all(
    order.items.map((item) =>
      Product.updateOne({ _id: item.product }, { $inc: { stock: item.quantity } })
    )
  );
  return order;
}

function readSessionId(req) {
  const value = String((req.query && req.query.session_id) || (req.body && req.body.session_id) || '');
  if (!value) {
    throw ApiError.badRequest('Missing Stripe session id', undefined, 'STRIPE_SESSION_MISSING');
  }
  return value;
}

// POST /api/payments/stripe/webhook — raw body, signature checked first.
const webhook = asyncHandler(async (req, res) => {
  const event = stripe.verifyWebhook(req.body, req.headers['stripe-signature']);
  const session = (event && event.data && event.data.object) || {};

  if (event.type === 'checkout.session.completed') {
    const order = await findOrderForSession(session);
    // An async method can complete unpaid; only real money confirms the order.
    const paid = !session.payment_status || session.payment_status === 'paid';
    if (order && paid) await markOrderPaid(order, session);
  } else if (event.type === 'checkout.session.expired' || event.type === 'checkout.session.async_payment_failed') {
    const order = await findOrderForSession(session);
    if (order) await releaseOrder(order, 'The Stripe payment did not complete');
  }

  // Always 200 once the signature is good, so Stripe stops retrying.
  res.json({ received: true });
});

// GET /api/payments/stripe/success?session_id=... — the page the customer lands on.
const success = asyncHandler(async (req, res) => {
  const sessionId = readSessionId(req);
  const order = await Order.findOne({ paymentSessionId: sessionId, user: req.user.id });
  if (!order) throw ApiError.notFound('Order not found');

  if (order.paymentStatus !== 'paid') {
    // The webhook is the source of truth, but it can arrive a second after the
    // browser does. Asking Stripe directly makes the page correct either way.
    try {
      const session = await stripe.retrieveSession(sessionId);
      if (session && session.payment_status === 'paid') await markOrderPaid(order, session);
    } catch (error) {
      console.warn('[stripe] could not read the session on the success page:', error.message);
    }
  }

  res.json({ order: order.toJSON() });
});

// GET /api/payments/stripe/cancel?session_id=... — the customer pressed back.
const cancel = asyncHandler(async (req, res) => {
  const sessionId = readSessionId(req);
  const order = await Order.findOne({ paymentSessionId: sessionId, user: req.user.id });
  if (!order) throw ApiError.notFound('Order not found');

  await releaseOrder(order, 'Payment cancelled by customer');
  res.json({ order: order.toJSON() });
});

module.exports = { webhook, success, cancel, markOrderPaid, releaseOrder };
