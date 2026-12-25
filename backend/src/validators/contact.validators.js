'use strict';

const { body } = require('express-validator');

/**
 * The contact form. Every field the page sends is checked here as well as in
 * the browser, because the endpoint is public.
 *
 * "company" is the honeypot: it is hidden in the page, so a real visitor leaves
 * it empty. It is deliberately not validated: a filled one is answered normally
 * and dropped in the controller, so a script cannot learn it was spotted.
 */
const contactRules = [
  body('name').trim().notEmpty().withMessage('Enter your name').isLength({ max: 80 }),
  body('email')
    .trim()
    .isEmail()
    .withMessage('Enter a valid email address')
    .isLength({ max: 160 })
    .normalizeEmail(),
  body('phone').trim().notEmpty().withMessage('Enter a phone number').isLength({ max: 30 }),
  body('subject').optional({ values: 'falsy' }).trim().isLength({ max: 120 }),
  body('message')
    .trim()
    .notEmpty()
    .withMessage('Write your message')
    .isLength({ min: 5 })
    .withMessage('Write a little more')
    .isLength({ max: 4000 }),
  body('language').optional({ values: 'falsy' }).isIn(['ar', 'en']),
  body('company').optional({ values: 'falsy' }).isString(),
];

module.exports = { contactRules };
