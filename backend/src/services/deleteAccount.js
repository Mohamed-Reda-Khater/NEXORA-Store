'use strict';

/**
 * Removes a user and everything that hangs off it, in one place, so the admin
 * delete and a customer deleting their own account cannot drift apart.
 *
 * The counts are read first (they are reported back), then every table that
 * points at the user is cleared, then the user itself. Product ratings live on
 * the product document, so each product the person reviewed is rebuilt
 * afterwards from the reviews that are left.
 */
const Order = require('../models/Order');
const Review = require('../models/Review');
const Cart = require('../models/Cart');
const AuthToken = require('../models/AuthToken');

async function countAndRemove(user) {
  const [orders, reviews, cart, tokens] = await Promise.all([
    Order.find({ user: user._id }).select('items').lean(),
    Review.find({ user: user._id }).select('product').lean(),
    Cart.findOne({ user: user._id }).lean(),
    AuthToken.countDocuments({ user: user._id }),
  ]);

  const removed = {
    orders: orders.length,
    orderItems: orders.reduce((total, order) => total + (order.items ? order.items.length : 0), 0),
    reviews: reviews.length,
    cartItems: cart && cart.items ? cart.items.length : 0,
    wishlistItems: user.wishlist ? user.wishlist.length : 0,
    addresses: user.addresses ? user.addresses.length : 0,
    tokens,
  };

  const reviewedProducts = [...new Set(reviews.map((review) => String(review.product)))];

  await Order.deleteMany({ user: user._id });
  await Review.deleteMany({ user: user._id });
  await Cart.deleteOne({ user: user._id });
  await AuthToken.deleteMany({ user: user._id });
  await user.deleteOne();

  await Promise.all(reviewedProducts.map((productId) => Review.recalculateProductRating(productId)));

  return removed;
}

module.exports = { countAndRemove };
