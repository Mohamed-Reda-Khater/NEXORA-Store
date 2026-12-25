'use strict';

const Review = require('../models/Review');
const Product = require('../models/Product');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');

// POST /api/products/:productId/reviews
// One review per customer per product: submitting again edits the existing review.
const createOrUpdateReview = asyncHandler(async (req, res) => {
  const product = await Product.findById(req.params.productId).select('_id isActive');
  if (!product || !product.isActive) throw ApiError.notFound('Product not found');

  const payload = {
    rating: req.body.rating,
    title: req.body.title || '',
    comment: req.body.comment || '',
  };

  let review = await Review.findOne({ product: product._id, user: req.user.id });
  const created = !review;

  if (review) {
    review.set(payload);
  } else {
    review = new Review({ ...payload, product: product._id, user: req.user.id });
  }

  await review.save();
  await Review.recalculateProductRating(product._id);

  res.status(created ? 201 : 200).json({
    review: {
      _id: review._id,
      rating: review.rating,
      title: review.title,
      comment: review.comment,
      createdAt: review.createdAt,
      updatedAt: review.updatedAt,
      user: { _id: req.user._id, name: req.user.name },
    },
  });
});

// GET /api/reviews/mine
const listMyReviews = asyncHandler(async (req, res) => {
  const items = await Review.find({ user: req.user.id })
    .populate('product', 'name slug images')
    .sort({ createdAt: -1 })
    .lean();
  res.json({ items });
});

// DELETE /api/reviews/:reviewId
const deleteReview = asyncHandler(async (req, res) => {
  const review = await Review.findById(req.params.reviewId);
  if (!review) throw ApiError.notFound('Review not found');

  const isOwner = String(review.user) === String(req.user.id);
  if (!isOwner && req.user.role !== 'admin') {
    throw ApiError.forbidden('You can only delete your own review');
  }

  await review.deleteOne();
  await Review.recalculateProductRating(review.product);

  res.json({ message: 'Review deleted' });
});

module.exports = { createOrUpdateReview, listMyReviews, deleteReview };
