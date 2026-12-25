'use strict';

const express = require('express');
const controller = require('../controllers/review.controller');
const validate = require('../middleware/validate');
const { authenticate } = require('../middleware/auth');
const { reviewIdRule } = require('../validators/review.validators');

const router = express.Router();

router.use(authenticate);

router.get('/mine', controller.listMyReviews);
router.delete('/:reviewId', reviewIdRule, validate, controller.deleteReview);

module.exports = router;
