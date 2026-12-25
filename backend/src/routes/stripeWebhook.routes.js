'use strict';

const express = require('express');
const controller = require('../controllers/payment.controller');

const router = express.Router();

// Stripe signs the exact bytes it sent, so this route keeps the body as a
// Buffer. It is mounted before express.json() for that reason.
router.post('/', express.raw({ type: '*/*', limit: '1mb' }), controller.webhook);

module.exports = router;
