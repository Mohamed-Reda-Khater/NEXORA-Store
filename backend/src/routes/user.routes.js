'use strict';

const express = require('express');
const controller = require('../controllers/user.controller');
const validate = require('../middleware/validate');
const { authenticate } = require('../middleware/auth');
const { addressRules, addressIdRule } = require('../validators/user.validators');

const router = express.Router();

router.use(authenticate);

router.get('/me/addresses', controller.listAddresses);
router.post('/me/addresses', addressRules, validate, controller.createAddress);
router.patch('/me/addresses/:addressId', addressIdRule, addressRules, validate, controller.updateAddress);
router.delete('/me/addresses/:addressId', addressIdRule, validate, controller.deleteAddress);
router.patch('/me/addresses/:addressId/default', addressIdRule, validate, controller.setDefaultAddress);

module.exports = router;
