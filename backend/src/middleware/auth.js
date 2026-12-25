'use strict';

const User = require('../models/User');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { verifyToken } = require('../utils/jwt');

function readBearerToken(req) {
  const header = req.headers.authorization || '';
  if (!header.startsWith('Bearer ')) return null;
  const token = header.slice(7).trim();
  return token || null;
}

// Rejects the request when there is no valid token.
const authenticate = asyncHandler(async (req, _res, next) => {
  const token = readBearerToken(req);
  if (!token) throw ApiError.unauthorized('Authentication required');

  let payload;
  try {
    payload = verifyToken(token);
  } catch {
    throw ApiError.unauthorized('Your session has expired, please sign in again');
  }

  const user = await User.findById(payload.sub);
  if (!user) throw ApiError.unauthorized('Account no longer exists');
  if (typeof payload.tv === 'number' && payload.tv !== (user.tokenVersion || 0)) {
    throw ApiError.unauthorized('Your session has expired, please sign in again');
  }

  req.user = user;
  next();
});

// Attaches req.user when a token is present, but never fails the request.
const optionalAuth = asyncHandler(async (req, _res, next) => {
  const token = readBearerToken(req);
  if (!token) return next();
  try {
    const payload = verifyToken(token);
    const user = await User.findById(payload.sub);
    if (user && (typeof payload.tv !== 'number' || payload.tv === (user.tokenVersion || 0))) {
      req.user = user;
    }
  } catch {
    /* ignore invalid tokens on public routes */
  }
  return next();
});

// Role gate. Authorisation is enforced here on the server, not in the Angular router.
function restrictTo(...roles) {
  return (req, _res, next) => {
    if (!req.user) return next(ApiError.unauthorized());
    if (!roles.includes(req.user.role)) {
      return next(ApiError.forbidden('Admin access required'));
    }
    return next();
  };
}

module.exports = { authenticate, optionalAuth, restrictTo };
