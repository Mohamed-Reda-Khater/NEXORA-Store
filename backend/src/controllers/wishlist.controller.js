'use strict';

const User = require('../models/User');
const Product = require('../models/Product');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');

const WISHLIST_FIELDS = 'name slug price compareAtPrice images stock brand ratingAverage ratingCount isActive';

async function wishlistResponse(userId) {
  const user = await User.findById(userId).populate({ path: 'wishlist', select: WISHLIST_FIELDS });
  const items = (user?.wishlist || []).filter(Boolean);
  return { items, count: items.length };
}

// GET /api/wishlist
const getWishlist = asyncHandler(async (req, res) => {
  res.json(await wishlistResponse(req.user.id));
});

// POST /api/wishlist/:productId
const addToWishlist = asyncHandler(async (req, res) => {
  const product = await Product.findById(req.params.productId).select('_id');
  if (!product) throw ApiError.notFound('Product not found');

  await User.updateOne({ _id: req.user.id }, { $addToSet: { wishlist: product._id } });
  res.status(201).json(await wishlistResponse(req.user.id));
});

// DELETE /api/wishlist/:productId
const removeFromWishlist = asyncHandler(async (req, res) => {
  await User.updateOne({ _id: req.user.id }, { $pull: { wishlist: req.params.productId } });
  res.json(await wishlistResponse(req.user.id));
});

module.exports = { getWishlist, addToWishlist, removeFromWishlist };
