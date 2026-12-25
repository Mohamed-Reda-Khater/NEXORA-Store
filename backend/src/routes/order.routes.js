'use strict';

const express = require('express');
const controller = require('../controllers/order.controller');
const validate = require('../middleware/validate');
const { authenticate } = require('../middleware/auth');
const { createOrderRules, orderIdRule } = require('../validators/order.validators');

const router = express.Router();

router.use(authenticate);

router.post('/', createOrderRules, validate, controller.createOrder);
router.get('/', controller.listMyOrders);
router.get('/:id', orderIdRule, validate, controller.getMyOrder);
router.post('/:id/cancel', orderIdRule, validate, controller.cancelMyOrder);

module.exports = router;
