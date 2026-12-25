'use strict';

const { body, param } = require('express-validator');

const addItemRules = [
  body('productId').isMongoId().withMessage('Unknown product'),
  body('quantity')
    .optional()
    .isInt({ min: 1, max: 99 })
    .withMessage('Quantity must be between 1 and 99')
    .toInt(),
];

const updateItemRules = [
  param('productId').isMongoId().withMessage('Unknown product'),
  body('quantity')
    .isInt({ min: 0, max: 99 })
    .withMessage('Quantity must be between 0 and 99')
    .toInt(),
];

const itemParamRule = [param('productId').isMongoId().withMessage('Unknown product')];

module.exports = { addItemRules, updateItemRules, itemParamRule };
