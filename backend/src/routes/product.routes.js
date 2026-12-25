'use strict';

const express = require('express');
const controller = require('../controllers/product.controller');
const reviewController = require('../controllers/review.controller');
const validate = require('../middleware/validate');
const { authenticate } = require('../middleware/auth');
const {
  listProductsRules,
  productSlugRule,
  productIdRule,
} = require('../validators/product.validators');
const { createReviewRules } = require('../validators/review.validators');

const router = express.Router();

router.get('/', listProductsRules, validate, controller.listProducts);
router.get('/facets', controller.getFacets);
router.get('/:slug', productSlugRule, validate, controller.getProductBySlug);
router.get('/:slug/related', productSlugRule, validate, controller.getRelatedProducts);
router.get('/:slug/reviews', productSlugRule, validate, controller.getProductReviews);
router.post(
  '/:productId/reviews',
  authenticate,
  createReviewRules,
  validate,
  reviewController.createOrUpdateReview
);

module.exports = router;
