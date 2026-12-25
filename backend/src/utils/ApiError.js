'use strict';

class ApiError extends Error {
  /**
   * @param {number} statusCode HTTP status
   * @param {string} message    English sentence, shown as-is if no translation exists
   * @param {*} [details]       Field-level detail for the client
   * @param {string} [code]     Stable machine code, so the client can translate it
   */
  constructor(statusCode, message, details, code) {
    super(message);
    this.name = 'ApiError';
    this.statusCode = statusCode;
    this.details = details;
    this.code = code;
    this.isOperational = true;
    Error.captureStackTrace(this, this.constructor);
  }

  static badRequest(message = 'Bad request', details, code) {
    return new ApiError(400, message, details, code);
  }

  static unauthorized(message = 'Authentication required', details, code) {
    return new ApiError(401, message, details, code);
  }

  static forbidden(message = 'You do not have permission to do that', details, code) {
    return new ApiError(403, message, details, code);
  }

  static notFound(message = 'Resource not found', details, code) {
    return new ApiError(404, message, details, code);
  }

  static conflict(message = 'Conflict', details, code) {
    return new ApiError(409, message, details, code);
  }

  static unprocessable(message = 'Validation failed', details, code) {
    return new ApiError(422, message, details, code);
  }

  static tooManyRequests(message = 'Too many attempts. Please wait a moment and try again.', details, code) {
    return new ApiError(429, message, details, code);
  }

  static unavailable(message = 'This service is not available right now', details, code) {
    return new ApiError(503, message, details, code);
  }
}

module.exports = ApiError;
