'use strict';

const { validationResult } = require('express-validator');
const ApiError = require('../utils/ApiError');

// Turns express-validator chains into a 422 response with field-level details.
function validate(req, _res, next) {
  const result = validationResult(req);
  if (result.isEmpty()) return next();

  const details = result.array().map((err) => ({
    field: err.path,
    message: err.msg,
  }));
  return next(ApiError.unprocessable('Please check the highlighted fields', details));
}

module.exports = validate;
