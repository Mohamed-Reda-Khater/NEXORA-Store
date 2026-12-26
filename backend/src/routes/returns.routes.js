'use strict';

const express = require('express');
const controller = require('../controllers/return.controller');
const { authenticate } = require('../middleware/auth');

const router = express.Router();

// GET /api/returns — the signed-in customer's own return requests.
router.get('/', authenticate, controller.mine);

module.exports = router;
