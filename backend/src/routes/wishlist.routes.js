'use strict';

const express = require('express');
const { param } = require('express-validator');
const controller = require('../controllers/wishlist.controller');
const validate = require('../middleware/validate');
const { authenticate } = require('../middleware/auth');

const router = express.Router();

router.use(authenticate);

router.get('/', controller.getWishlist);
router.post('/:productId', [param('productId').isMongoId().withMessage('Unknown product')], validate, controller.addToWishlist);
router.delete('/:productId', [param('productId').isMongoId().withMessage('Unknown product')], validate, controller.removeFromWishlist);

module.exports = router;
