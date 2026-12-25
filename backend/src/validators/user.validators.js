'use strict';

const { body, param } = require('express-validator');

const addressRules = [
  body('fullName').trim().notEmpty().withMessage('Full name is required').isLength({ max: 80 }),
  body('phone').trim().notEmpty().withMessage('Phone is required').isLength({ max: 30 }),
  body('street').trim().notEmpty().withMessage('Street address is required').isLength({ max: 160 }),
  body('city').trim().notEmpty().withMessage('City is required').isLength({ max: 60 }),
  body('state').optional({ values: 'falsy' }).trim().isLength({ max: 60 }),
  body('postalCode').optional({ values: 'falsy' }).trim().isLength({ max: 20 }),
  body('country').optional({ values: 'falsy' }).trim().isLength({ max: 60 }),
  body('label').optional({ values: 'falsy' }).trim().isLength({ max: 40 }),
  body('isDefault').optional().isBoolean().toBoolean(),
];

const addressIdRule = [param('addressId').isMongoId().withMessage('Unknown address')];

/** The admin customer routes take a user id. */
const customerIdRule = [param('id').isMongoId().withMessage('Unknown customer')];

module.exports = { addressRules, addressIdRule, customerIdRule };
