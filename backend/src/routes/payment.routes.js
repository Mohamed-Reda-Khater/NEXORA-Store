'use strict';

const express = require('express');
const controller = require('../controllers/payment.controller');
const { authenticate } = require('../middleware/auth');

const router = express.Router();

// The two pages the Stripe-hosted Checkout sends the customer back to.
router.get('/stripe/success', authenticate, controller.success);
router.get('/stripe/cancel', authenticate, controller.cancel);

module.exports = router;
