'use strict';

const express = require('express');
const controller = require('../controllers/newsletter.controller');

const router = express.Router();

router.get('/:code', controller.check);

module.exports = router;
