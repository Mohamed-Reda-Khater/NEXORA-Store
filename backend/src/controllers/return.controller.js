'use strict';

const Order = require('../models/Order');
const ReturnRequest = require('../models/ReturnRequest');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const payments = require('../services/payments');

const RETURN_WINDOW_DAYS = 14;

function windowEnds(order) {
  const from = order.deliveredAt || order.updatedAt || order.placedAt;
  return new Date(new Date(from).getTime() + RETURN_WINDOW_DAYS * 24 * 60 * 60 * 1000);
}

// POST /api/orders/:id/returns — the customer asks to send items back.
const create = asyncHandler(async (req, res) => {
  const order = await Order.findOne({ _id: req.params.id, user: req.user.id });
  if (!order) throw ApiError.notFound('Order not found');

  if (order.status !== 'delivered') {
    throw ApiError.badRequest(
      'Only a delivered order can be returned',
      undefined,
      'RETURN_NOT_DELIVERED'
    );
  }
  const ends = windowEnds(order);
  if (Date.now() > ends.getTime()) {
    throw ApiError.badRequest(
      `The return window for this order closed on ${ends.toISOString().slice(0, 10)}`,
      undefined,
      'RETURN_WINDOW_CLOSED'
    );
  }

  const existing = await ReturnRequest.findOne({
    order: order._id,
    status: { $in: ['requested', 'approved', 'received'] },
  });
  if (existing) {
    throw ApiError.conflict('A return for this order is already open', undefined, 'RETURN_ALREADY_OPEN');
  }

  const reason = String(req.body.reason || '').trim();
  if (reason.length < 3) {
    throw ApiError.badRequest('Tell us why you are returning it', undefined, 'RETURN_REASON_REQUIRED');
  }

  // Whole lines only: the customer picks which items go back.
  const wanted = Array.isArray(req.body.productIds) ? req.body.productIds.map(String) : [];
  const items = order.items
    .filter((item) => wanted.length === 0 || wanted.includes(String(item.product)))
    .map((item) => ({
      product: item.product,
      name: item.name,
      quantity: item.quantity,
      lineTotal: item.lineTotal,
    }));
  if (items.length === 0) {
    throw ApiError.badRequest('Choose at least one item to return', undefined, 'RETURN_NO_ITEMS');
  }

  const request = await ReturnRequest.create({
    order: order._id,
    orderNumber: order.orderNumber,
    user: req.user.id,
    items,
    reason,
    note: String(req.body.note || '').trim(),
    status: 'requested',
    history: [{ status: 'requested', at: new Date(), note: reason }],
  });

  res.status(201).json({ return: request.toJSON(), windowEndsAt: ends });
});

// GET /api/orders/:id/returns — what the order page shows for this order.
const forOrder = asyncHandler(async (req, res) => {
  const order = await Order.findOne({ _id: req.params.id, user: req.user.id }).select('_id status deliveredAt updatedAt placedAt');
  if (!order) throw ApiError.notFound('Order not found');

  const requests = await ReturnRequest.find({ order: order._id }).sort({ createdAt: -1 }).lean();
  res.json({
    items: requests,
    canRequest: order.status === 'delivered' && Date.now() <= windowEnds(order).getTime(),
    windowDays: RETURN_WINDOW_DAYS,
    windowEndsAt: windowEnds(order),
  });
});

// GET /api/returns — the customer's own return requests.
const mine = asyncHandler(async (req, res) => {
  const items = await ReturnRequest.find({ user: req.user.id }).sort({ createdAt: -1 }).lean();
  res.json({ items });
});

// GET /api/admin/returns — every request, newest first.
const list = asyncHandler(async (req, res) => {
  const items = await ReturnRequest.find()
    .sort({ createdAt: -1 })
    .limit(200)
    .populate('user', 'name email')
    .lean();
  res.json({ items });
});

// PATCH /api/admin/returns/:id — move a request along.
const updateStatus = asyncHandler(async (req, res) => {
  // "requested" is here so a rejected return can be put back in the queue.
  const allowed = ['requested', 'approved', 'rejected', 'received', 'refunded'];
  const status = String(req.body.status || '');
  if (!allowed.includes(status)) {
    throw ApiError.badRequest('Unknown return status', undefined, 'RETURN_STATUS_INVALID');
  }
  const request = await ReturnRequest.findById(req.params.id);
  if (!request) throw ApiError.notFound('Return request not found');

  if (request.status === 'refunded' && status === 'refunded') {
    throw ApiError.badRequest('This return has already been refunded', undefined, 'RETURN_ALREADY_REFUNDED');
  }

  // Refunding is money leaving the shop, so it only happens when money actually
  // came in: an unpaid or cash-on-delivery order that was never collected has
  // nothing to send back.
  if (status === 'refunded') {
    const order = await Order.findById(request.order);
    if (!order) throw ApiError.notFound('The order for this return no longer exists');

    if (order.paymentStatus !== 'paid') {
      throw ApiError.badRequest(
        'This order was never charged, so there is nothing to refund. Close the return as received instead.',
        undefined,
        'RETURN_NOT_CHARGED'
      );
    }

    if (order.paymentMethod === 'card') {
      // Stripe is the source of truth: a refused refund leaves everything as it was.
      const refund = await payments.getProvider('card').refund(order);
      order.paymentStatus = 'refunded';
      order.statusHistory.push({
        status: order.status,
        at: new Date(),
        note: `Refunded through Stripe (${refund.refundId})`,
      });
    } else {
      // Cash on delivery: the money went back across the counter.
      order.paymentStatus = 'refunded';
      order.statusHistory.push({
        status: order.status,
        at: new Date(),
        note: 'Cash refunded to the customer',
      });
    }
    await order.save();
  }

  request.status = status;
  request.adminNote = String(req.body.adminNote || request.adminNote || '').trim();
  request.history.push({ status, at: new Date(), note: request.adminNote });
  await request.save();

  res.json({ return: request.toJSON() });
});

module.exports = { create, forOrder, mine, list, updateStatus, RETURN_WINDOW_DAYS };
