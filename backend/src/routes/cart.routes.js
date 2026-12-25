'use strict';

const express = require('express');
const controller = require('../controllers/cart.controller');
const validate = require('../middleware/validate');
const { authenticate } = require('../middleware/auth');
const { addItemRules, updateItemRules, itemParamRule } = require('../validators/cart.validators');

const router = express.Router();

router.use(authenticate);

router.get('/', controller.getCart);
router.delete('/', controller.clearCart);
router.post('/items', addItemRules, validate, controller.addItem);
router.patch('/items/:productId', updateItemRules, validate, controller.updateItem);
router.delete('/items/:productId', itemParamRule, validate, controller.removeItem);

module.exports = router;
