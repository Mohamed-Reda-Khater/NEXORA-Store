'use strict';

const Setting = require('../models/Setting');
const asyncHandler = require('../utils/asyncHandler');
const ApiError = require('../utils/ApiError');

// POST /api/admin/mail/refresh-token — stores the Gmail refresh token in Mongo
// so mail works without touching the host environment.
const saveRefreshToken = asyncHandler(async (req, res) => {
  const token = String(req.body.refreshToken || '').trim();
  if (token.length < 20) throw ApiError.badRequest('A refresh token is required', undefined, 'TOKEN_REQUIRED');
  await Setting.findOneAndUpdate({ key: 'mail.refreshToken' }, { value: token }, { upsert: true });
  res.json({ saved: true });
});

const tokenStatus = asyncHandler(async (_req, res) => {
  const row = await Setting.findOne({ key: 'mail.refreshToken' }).lean();
  res.json({ configured: !!(row && row.value) });
});

module.exports = { saveRefreshToken, tokenStatus };
