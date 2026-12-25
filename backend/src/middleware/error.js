'use strict';

const env = require('../config/env');
const ApiError = require('../utils/ApiError');

function notFound(req, _res, next) {
  next(ApiError.notFound(`Route not found: ${req.method} ${req.originalUrl}`));
}

// Centralised error handling: every failure leaves the API in the same JSON shape.
// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, _next) {
  let statusCode = err.statusCode || 500;
  let message = err.message || 'Something went wrong';
  let details = err.details;
  // Only our own stable string codes travel to the client; Mongo's numeric ones do not.
  const code = typeof err.code === 'string' ? err.code : undefined;

  if (err.name === 'ValidationError' && err.errors) {
    statusCode = 422;
    message = 'Please check the highlighted fields';
    details = Object.values(err.errors).map((e) => ({ field: e.path, message: e.message }));
  } else if (err.name === 'CastError') {
    statusCode = 400;
    message = `Invalid value for ${err.path}`;
  } else if (err.code === 11000) {
    statusCode = 409;
    const field = Object.keys(err.keyValue || {})[0] || 'field';
    message =
      field === 'slug'
        ? 'That name is already taken, please choose another'
        : `That ${field} is already in use`;
    details = err.keyValue ? [{ field, value: err.keyValue[field] }] : undefined;
  } else if (err.type === 'entity.parse.failed') {
    statusCode = 400;
    message = 'Malformed JSON in request body';
  } else if (err.code === 'LIMIT_FILE_SIZE') {
    statusCode = 413;
    message = 'Image is too large';
  } else if (err.code === 'LIMIT_UNEXPECTED_FILE') {
    statusCode = 400;
    message = 'Unexpected file field';
  }

  // A 5xx that we raised on purpose (an unconfigured service, a failed send)
  // has already been logged where it happened; only surprises need a stack here.
  if (statusCode >= 500 && !err.isOperational) {
    console.error('[error]', err);
  }

  res.status(statusCode).json({
    error: {
      message,
      statusCode,
      ...(code ? { code } : {}),
      ...(details ? { details } : {}),
      ...(env.isProduction || statusCode < 500 ? {} : { stack: err.stack }),
    },
  });
}

module.exports = { notFound, errorHandler };
