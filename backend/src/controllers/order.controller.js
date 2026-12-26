'use strict';

const Order = require('../models/Order');
const Cart = require('../models/Cart');
const Product = require('../models/Product');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const env = require('../config/env');
const { calculateTotals } = require('../services/pricing');
const payments = require('../services/payments');
const { sendOrderConfirmation } = require('../services/orderMailer');
const coupons = require('../services/coupons');

function resolveShippingAddress(req) {
  const { addressId, shippingAddress } = req.body;

  if (addressId) {
    const saved = req.user.addresses.id(addressId);
    if (!saved) throw ApiError.badRequest('That saved address no longer exists');
    return {
      fullName: saved.fullName,
      phone: saved.phone,
      street: saved.street,
      city: saved.city,
      state: saved.state || '',
      postalCode: saved.postalCode || '',
      country: saved.country || 'Egypt',
    };
  }

  if (shippingAddress && shippingAddress.fullName && shippingAddress.street && shippingAddress.city) {
    return {
      fullName: shippingAddress.fullName,
      phone: shippingAddress.phone || req.user.phone || '',
      street: shippingAddress.street,
      city: shippingAddress.city,
      state: shippingAddress.state || '',
      postalCode: shippingAddress.postalCode || '',
      country: shippingAddress.country || 'Egypt',
    };
  }

  throw ApiError.badRequest('A shipping address is required');
}

async function resolveRequestedItems(req) {
  const bodyItems = Array.isArray(req.body.items) && req.body.items.length ? req.body.items : null;

  if (bodyItems) {
    return {
      fromCart: false,
      requested: bodyItems.map((item) => ({
        productId: item.productId,
        quantity: Math.max(1, Number(item.quantity) || 1),
      })),
    };
  }

  const cart = await Cart.findOne({ user: req.user.id }).lean();
  if (!cart || cart.items.length === 0) throw ApiError.badRequest('Your cart is empty');

  return {
    fromCart: true,
    requested: cart.items.map((item) => ({ productId: String(item.product), quantity: item.quantity })),
  };
}

// POST /api/orders
const createOrder = asyncHandler(async (req, res) => {
  const paymentMethod = req.body.paymentMethod || 'cod';
  const provider = payments.getProvider(paymentMethod);
  const shippingAddress = resolveShippingAddress(req);
  const { fromCart, requested } = await resolveRequestedItems(req);

  const products = await Product.find({ _id: { $in: requested.map((r) => r.productId) } });
  const productMap = new Map(products.map((p) => [String(p._id), p]));

  // Snapshot the product data now: later price or name edits must not rewrite history.
  const items = requested.map(({ productId, quantity }) => {
    const product = productMap.get(String(productId));
    if (!product) throw ApiError.badRequest('One of the products is no longer available');
    if (!product.isActive) throw ApiError.badRequest(`${product.name} is no longer available`);
    if (product.stock < quantity) {
      throw ApiError.conflict(`Only ${product.stock} of ${product.name} left in stock`);
    }
    return {
      product: product._id,
      name: product.name,
      nameAr: product.nameAr || '',
      slug: product.slug,
      image: product.images[0] || '',
      price: product.price,
      quantity,
      lineTotal: Math.round(product.price * quantity * 100) / 100,
    };
  });

  // A discount code is checked before any stock is reserved, so a bad code
  // never holds a product.
  const couponCode = String(req.body.couponCode || '').trim().toUpperCase();
  let coupon = null;
  if (couponCode) {
    coupon = await coupons.find(couponCode);
    if (!coupon || !coupon.isUsable()) {
      throw ApiError.badRequest('That discount code is not valid', undefined, 'COUPON_INVALID');
    }
  }

  const totals = calculateTotals(items, coupon ? coupon.percent : 0);
  const reserved = [];

  try {
    // Reserve stock one line at a time so two shoppers cannot buy the same unit.
    for (const item of items) {
      const updated = await Product.findOneAndUpdate(
        { _id: item.product, isActive: true, stock: { $gte: item.quantity } },
        { $inc: { stock: -item.quantity } },
        { new: true }
      );
      if (!updated) {
        throw ApiError.conflict(`${item.name} just sold out, please adjust your cart`);
      }
      reserved.push(item);
    }

    const order = await Order.create({
      user: req.user.id,
      items,
      shippingAddress,
      paymentMethod,
      grossSubtotal: totals.gross,
      discount: totals.discount,
      couponCode: coupon ? coupon.code : '',
      subtotal: totals.subtotal,
      shippingFee: totals.shippingFee,
      total: totals.total,
      currency: env.currency,
      customerNote: req.body.customerNote || '',
      status: 'pending',
      paymentStatus: 'pending',
    });

    // Burn the code only once the order exists, so a failed checkout keeps it usable.
    if (coupon) {
      coupon.usedAt = new Date();
      coupon.usedOrder = order._id;
      await coupon.save();
    }

    const payment = await provider.initiate(order, { customerEmail: req.user.email });
    order.paymentStatus = payment.paymentStatus;
    order.status = payment.status;
    if (payment.sessionId) order.paymentSessionId = payment.sessionId;
    if (payment.paymentIntentId) order.paymentIntentId = payment.paymentIntentId;
    await order.save();

    // Cash on delivery is final at this point, so the cart can be emptied. A card
    // order is not: if the customer abandons Stripe, the cart must still be there.
    // The card flow clears the ordered lines when the payment is confirmed.
    if (fromCart && provider.method === 'cod') {
      await Cart.updateOne({ user: req.user.id }, { $set: { items: [] } });
    }

    // Cash on delivery is confirmed now, so the buyer gets the confirmation here.
    // A card order is confirmed by the payment webhook instead.
    if (provider.method === 'cod') {
      await sendOrderConfirmation(order);
    }

    res.status(201).json({
      order: order.toJSON(),
      payment: {
        method: provider.method,
        label: provider.label,
        instructions: payment.instructions,
        reference: payment.reference,
        // Present for card orders: send the browser to Stripe's hosted page.
        redirectUrl: payment.url || null,
      },
    });
  } catch (error) {
    // Put the stock back if anything failed after reservation.
    await Promise.all(
      reserved.map((item) =>
        Product.updateOne({ _id: item.product }, { $inc: { stock: item.quantity } })
      )
    );
    throw error;
  }
});

// GET /api/orders
const listMyOrders = asyncHandler(async (req, res) => {
  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(30, Math.max(1, Number(req.query.limit) || 10));

  const [items, total] = await Promise.all([
    Order.find({ user: req.user.id })
      .select('orderNumber status paymentStatus paymentMethod total currency items placedAt createdAt')
      .sort({ placedAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    Order.countDocuments({ user: req.user.id }),
  ]);

  res.json({
    items,
    pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
  });
});

// GET /api/orders/:id
const getMyOrder = asyncHandler(async (req, res) => {
  const order = await Order.findOne({ _id: req.params.id, user: req.user.id }).lean();
  if (!order) throw ApiError.notFound('Order not found');
  res.json({ order });
});

// POST /api/orders/:id/cancel
const cancelMyOrder = asyncHandler(async (req, res) => {
  const order = await Order.findOne({ _id: req.params.id, user: req.user.id });
  if (!order) throw ApiError.notFound('Order not found');

  if (!['pending', 'confirmed'].includes(order.status)) {
    throw ApiError.badRequest('This order can no longer be cancelled. Please contact us.');
  }

  if (order.paymentStatus === 'paid') {
    throw ApiError.badRequest(
      'This order is already paid. Please contact us so we can cancel and refund it.',
      undefined,
      'ORDER_ALREADY_PAID'
    );
  }

  order.status = 'cancelled';
  order.statusHistory.push({ status: 'cancelled', at: new Date(), note: 'Cancelled by customer' });
  await order.save();

  await Promise.all(
    order.items.map((item) =>
      Product.updateOne({ _id: item.product }, { $inc: { stock: item.quantity } })
    )
  );

  res.json({ order: order.toJSON() });
});

module.exports = { createOrder, listMyOrders, getMyOrder, cancelMyOrder };
