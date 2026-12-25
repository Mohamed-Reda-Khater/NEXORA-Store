'use strict';

const { body, param } = require('express-validator');

const createCategoryRules = [
  body('name').trim().notEmpty().withMessage('Category name is required').isLength({ max: 60 }),
  body('description').optional({ values: 'falsy' }).trim().isLength({ max: 300 }),
  body('isActive').optional().isBoolean().toBoolean(),
];

const updateCategoryRules = [
  body('name')
    .optional()
    .trim()
    .notEmpty()
    .withMessage('Category name cannot be empty')
    .isLength({ max: 60 }),
  body('description').optional({ values: 'falsy' }).trim().isLength({ max: 300 }),
  body('isActive').optional().isBoolean().toBoolean(),
];

const categoryIdRule = [param('id').isMongoId().withMessage('Unknown category')];

module.exports = { createCategoryRules, updateCategoryRules, categoryIdRule };
