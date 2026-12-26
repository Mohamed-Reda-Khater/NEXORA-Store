'use strict';

const express = require('express');
const controller = require('../controllers/order.controller');
const returnController = require('../controllers/return.controller');
const validate = require('../middleware/validate');
const { authenticate } = require('../middleware/auth');
const { createOrderRules, orderIdRule } = require('../validators/order.validators');

const router = express.Router();

router.use(authenticate);

router.post('/', createOrderRules, validate, controller.createOrder);
router.get('/', controller.listMyOrders);
router.get('/:id', orderIdRule, validate, controller.getMyOrder);
router.post('/:id/cancel', orderIdRule, validate, controller.cancelMyOrder);

// Returns: ask to send items back, and read what has been asked for this order.
router.post('/:id/returns', orderIdRule, validate, returnController.create);
router.get('/:id/returns', orderIdRule, validate, returnController.forOrder);

module.exports = router;
