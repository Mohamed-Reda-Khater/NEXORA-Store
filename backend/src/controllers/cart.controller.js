'use strict';

const Cart = require('../models/Cart');
const Product = require('../models/Product');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { calculateTotals } = require('../services/pricing');

/**
 * Compares a cart line's product reference with an id. The reference is an
 * ObjectId on a plain read and a populated document after populate(), so both
 * shapes have to be handled.
 */
function sameProduct(entry, productId) {
  return String(entry.product?._id ?? entry.product) === String(productId);
}

/**
 * Drops every line that points at a product and returns how many went.
 *
 * Filtering the array and saving is deliberate: the cart lines are stored
 * without an _id, so Mongoose cannot address one of them with deleteOne() and
 * throws "Mongoose does not know how to remove an ArraySubdocument that has no
 * _id". This also works for carts written before the lines carried an _id.
 */
function dropProduct(cart, productId) {
  const before = cart.items.length;
  cart.items = cart.items.filter((entry) => !sameProduct(entry, productId));
  return before - cart.items.length;
}

async function loadCart(userId) {
  let cart = await Cart.findOne({ user: userId });
  if (!cart) cart = await Cart.create({ user: userId, items: [] });
  await cart.populate('items.product', 'name slug price images stock isActive brand');
  return cart;
}

function toResponse(cart) {
  const items = cart.items
    .filter((item) => item.product)
    .map((item) => ({
      product: {
        _id: item.product._id,
        name: item.product.name,
        slug: item.product.slug,
        price: item.product.price,
        images: item.product.images,
        stock: item.product.stock,
        isActive: item.product.isActive,
        brand: item.product.brand,
      },
      quantity: item.quantity,
      lineTotal: Math.round(item.product.price * item.quantity * 100) / 100,
    }));

  const totals = calculateTotals(items.map((i) => ({ price: i.product.price, quantity: i.quantity })));
  return { items, ...totals };
}

// GET /api/cart
const getCart = asyncHandler(async (req, res) => {
  const cart = await loadCart(req.user.id);
  res.json(toResponse(cart));
});

// POST /api/cart/items
const addItem = asyncHandler(async (req, res) => {
  const { productId } = req.body;
  const quantity = Number(req.body.quantity) || 1;

  const product = await Product.findById(productId);
  if (!product || !product.isActive) throw ApiError.notFound('Product not available');
  if (product.stock < 1) throw ApiError.badRequest('This product is out of stock');

  const cart = await loadCart(req.user.id);
  const existing = cart.items.find((item) => sameProduct(item, productId));
  const nextQuantity = (existing ? existing.quantity : 0) + quantity;

  if (nextQuantity > product.stock) {
    throw ApiError.badRequest(`Only ${product.stock} left in stock`);
  }

  if (existing) {
    existing.quantity = nextQuantity;
  } else {
    cart.items.push({ product: product._id, quantity });
  }

  await cart.save();
  const updated = await loadCart(req.user.id);
  res.status(201).json(toResponse(updated));
});

// PATCH /api/cart/items/:productId
const updateItem = asyncHandler(async (req, res) => {
  const { quantity } = req.body;
  const cart = await Cart.findOne({ user: req.user.id });
  if (!cart) throw ApiError.notFound('Your cart is empty');

  const item = cart.items.find((entry) => sameProduct(entry, req.params.productId));
  if (!item) throw ApiError.notFound('This item is not in your cart');

  if (quantity === 0) {
    dropProduct(cart, req.params.productId);
  } else {
    const product = await Product.findById(item.product);
    if (!product || !product.isActive) throw ApiError.notFound('Product not available');
    if (quantity > product.stock) throw ApiError.badRequest(`Only ${product.stock} left in stock`);
    item.quantity = quantity;
  }

  await cart.save();
  const updated = await loadCart(req.user.id);
  res.json(toResponse(updated));
});

// DELETE /api/cart/items/:productId
const removeItem = asyncHandler(async (req, res) => {
  const cart = await Cart.findOne({ user: req.user.id });
  if (!cart) throw ApiError.notFound('Your cart is empty');

  const removed = dropProduct(cart, req.params.productId);
  if (removed === 0) throw ApiError.notFound('This item is not in your cart');

  await cart.save();

  const updated = await loadCart(req.user.id);
  res.json(toResponse(updated));
});

// DELETE /api/cart
const clearCart = asyncHandler(async (req, res) => {
  const cart = await loadCart(req.user.id);
  cart.items = [];
  await cart.save();
  res.json(toResponse(cart));
});

module.exports = { getCart, addItem, updateItem, removeItem, clearCart, loadCart, toResponse };
