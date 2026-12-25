'use strict';

const express = require('express');
const controller = require('../controllers/contact.controller');
const validate = require('../middleware/validate');
const rateLimit = require('../middleware/rateLimit');
const env = require('../config/env');
const { contactRules } = require('../validators/contact.validators');

const router = express.Router();

// One visitor writing five messages in a quarter of an hour is a person with a
// problem; thirty is a script. The window and the number are in .env.
const contactLimit = rateLimit({
  windowMs: env.contactRateLimitWindowMinutes * 60 * 1000,
  max: env.contactRateLimitMax,
  message: 'Too many messages from this connection. Please try again in a few minutes.',
});

router.post('/', contactLimit, contactRules, validate, controller.submit);

module.exports = router;
