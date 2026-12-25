'use strict';

const { body, param } = require('express-validator');

const createReviewRules = [
  param('productId').isMongoId().withMessage('Unknown product'),
  body('rating').isInt({ min: 1, max: 5 }).withMessage('Choose a rating from 1 to 5').toInt(),
  body('title').optional({ values: 'falsy' }).trim().isLength({ max: 100 }),
  body('comment').optional({ values: 'falsy' }).trim().isLength({ max: 1000 }),
];

const reviewIdRule = [param('reviewId').isMongoId().withMessage('Unknown review')];

module.exports = { createReviewRules, reviewIdRule };
