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

// POST /api/admin/mail/script-url - stores the deployed Apps Script web app
// URL, which the mailer falls back to when the Gmail API refuses the token.
const saveScriptUrl = asyncHandler(async (req, res) => {
  const url = String(req.body.url || '').trim();
  if (!/^https:\/\/script\.google\.com\/.+\/exec$/.test(url)) {
    throw ApiError.badRequest('A deployed Apps Script /exec URL is required', undefined, 'URL_REQUIRED');
  }
  await Setting.findOneAndUpdate({ key: 'mail.scriptUrl' }, { value: url }, { upsert: true });
  res.json({ saved: true, url });
});

const tokenStatus = asyncHandler(async (_req, res) => {
  const [token, script] = await Promise.all([
    Setting.findOne({ key: 'mail.refreshToken' }).lean(),
    Setting.findOne({ key: 'mail.scriptUrl' }).lean(),
  ]);
  res.json({
    configured: !!(token && token.value),
    scriptConfigured: !!(script && script.value),
  });
});

module.exports = { saveRefreshToken, saveScriptUrl, tokenStatus };
