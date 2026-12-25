'use strict';

const { body, param } = require('express-validator');

const createOrderRules = [
  body('paymentMethod').optional().isIn(['cod', 'card']).withMessage('Unsupported payment method'),
  body('addressId').optional({ values: 'falsy' }).isMongoId().withMessage('Choose a saved address'),
  body('shippingAddress').optional({ values: 'null' }).isObject().withMessage('Shipping address is required'),
  body('shippingAddress.fullName')
    .if(body('shippingAddress').exists())
    .trim()
    .notEmpty()
    .withMessage('Recipient name is required'),
  body('shippingAddress.phone')
    .if(body('shippingAddress').exists())
    .trim()
    .notEmpty()
    .withMessage('Phone is required'),
  body('shippingAddress.street')
    .if(body('shippingAddress').exists())
    .trim()
    .notEmpty()
    .withMessage('Street address is required'),
  body('shippingAddress.city')
    .if(body('shippingAddress').exists())
    .trim()
    .notEmpty()
    .withMessage('City is required'),
  body('customerNote').optional({ values: 'falsy' }).trim().isLength({ max: 500 }),
  body('items').optional().isArray(),
  body('items.*.productId').optional().isMongoId().withMessage('Unknown product'),
  body('items.*.quantity').optional().isInt({ min: 1, max: 99 }).toInt(),
];

const orderIdRule = [param('id').isMongoId().withMessage('Unknown order')];

const updateStatusRules = [
  body('status')
    .isIn(['pending', 'confirmed', 'processing', 'shipped', 'delivered', 'cancelled'])
    .withMessage('Unknown order status'),
  body('note').optional({ values: 'falsy' }).trim().isLength({ max: 300 }),
];

module.exports = { createOrderRules, orderIdRule, updateStatusRules };
