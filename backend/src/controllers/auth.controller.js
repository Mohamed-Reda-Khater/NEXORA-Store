'use strict';

const fs = require('fs');
const path = require('path');
const User = require('../models/User');
const Order = require('../models/Order');
const Review = require('../models/Review');
const Cart = require('../models/Cart');
const AuthToken = require('../models/AuthToken');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { signToken } = require('../utils/jwt');
const env = require('../config/env');
const mailer = require('../services/mailer');
const templates = require('../services/mailTemplates');
const authTokens = require('../services/authTokens');
const deleteAccount = require('../services/deleteAccount');
const google = require('../services/google');
const { uploadRoot } = require('../middleware/upload');
const fileStore = require('../services/fileStore');

/** The browser-facing shop origin: where a reset link and the Google callback point. */
function storeUrl() {
  return env.clientOrigin.split(',')[0].trim().replace(/\/+$/, '');
}

function resetLink(rawToken) {
  return `${storeUrl()}/reset-password?token=${encodeURIComponent(rawToken)}`;
}

function authPayload(user) {
  return { token: signToken(user), user: user.toJSON() };
}

/** What the client is told after a code has been sent: never the code itself. */
function verificationPayload(user) {
  return {
    requiresVerification: true,
    email: user.email,
    expiresInMinutes: env.otpTtlMinutes,
    resendAfterSeconds: env.otpResendCooldownSeconds,
    message: 'We sent a 6-digit code to your email address.',
  };
}

/**
 * Sends a message and decides what a failure means. A code the visitor needs
 * must not be lost silently, so that one fails the request; a welcome or
 * security notice is logged and the flow carries on.
 */
async function deliver({ to, subject, text, html }, { critical = false } = {}) {
  try {
    await mailer.send({ to, subject, text, html });
  } catch (error) {
    console.error(`[auth] mail to ${to} failed:`, error.message);
    if (critical) {
      throw ApiError.unavailable(
        'We could not send the email. Please try again in a moment.',
        undefined,
        'MAIL_SEND_FAILED'
      );
    }
  }
}

/** Issues a fresh confirmation code and mails it. Older codes stop working. */
async function startEmailVerification(user) {
  const { raw } = await authTokens.issue({
    user,
    purpose: 'email_verification',
    ttlMinutes: env.otpTtlMinutes,
    maxAttempts: env.otpMaxAttempts,
  });

  await deliver(
    {
      to: user.email,
      ...templates.verificationEmail({ name: user.name, code: raw, minutes: env.otpTtlMinutes }),
    },
    { critical: true }
  );
}

const OTP_INVALID = 'That code is incorrect or has expired.';
const RESET_INVALID = 'This reset link is no longer valid. Please ask for a new one.';

// POST /api/auth/register
const register = asyncHandler(async (req, res) => {
  const { name, email, password, phone } = req.body;

  const existing = await User.findOne({ email });
  if (existing && existing.emailVerified) {
    throw ApiError.conflict('An account with this email already exists', undefined, 'EMAIL_IN_USE');
  }

  if (existing) {
    // An earlier attempt was never confirmed: let the visitor start again with
    // the details they just typed rather than leaving a half-made account.
    existing.name = name;
    if (phone !== undefined) existing.phone = phone;
    await existing.setPassword(password);
    await existing.save();
    await startEmailVerification(existing);
    return res.status(200).json(verificationPayload(existing));
  }

  const user = new User({ name, email, phone });
  await user.setPassword(password);
  await user.save();

  await startEmailVerification(user);
  return res.status(201).json(verificationPayload(user));
});

// POST /api/auth/verify-email
const verifyEmail = asyncHandler(async (req, res) => {
  const { email, code } = req.body;

  const user = await User.findOne({ email });
  if (!user) throw ApiError.badRequest(OTP_INVALID, undefined, 'OTP_INVALID');
  if (user.emailVerified) {
    throw ApiError.badRequest('This email is already confirmed. Please log in.', undefined, 'EMAIL_ALREADY_VERIFIED');
  }

  const record = await authTokens.latest(user._id, 'email_verification');
  if (!record) throw ApiError.badRequest(OTP_INVALID, undefined, 'OTP_INVALID');
  if (record.isExpired()) {
    throw ApiError.badRequest('That code has expired. Send a new one.', undefined, 'OTP_EXPIRED');
  }
  if (record.attempts >= record.maxAttempts) {
    throw ApiError.tooManyRequests(
      'Too many incorrect codes. Send a new one.',
      undefined,
      'OTP_TOO_MANY_ATTEMPTS'
    );
  }

  const matches = await record.matches(code);
  if (!matches) {
    record.attempts += 1;
    await record.save();
    const remaining = Math.max(0, record.maxAttempts - record.attempts);
    if (remaining === 0) {
      throw ApiError.tooManyRequests(
        'Too many incorrect codes. Send a new one.',
        undefined,
        'OTP_TOO_MANY_ATTEMPTS'
      );
    }
    throw ApiError.badRequest('That code is incorrect.', [{ field: 'code', message: String(remaining) }], 'OTP_INVALID');
  }

  await authTokens.consume(record);
  user.markEmailVerified();
  await user.save();

  await deliver({ to: user.email, ...templates.welcomeEmail({ name: user.name, storeUrl: storeUrl() }) });

  res.json(authPayload(user));
});

// POST /api/auth/resend-otp
const resendOtp = asyncHandler(async (req, res) => {
  const { email } = req.body;
  // The answer is the same whether or not the address is registered.
  const generic = {
    message: 'If that address still needs confirming, a new code is on its way.',
    resendAfterSeconds: env.otpResendCooldownSeconds,
  };

  const user = await User.findOne({ email });
  if (!user || user.emailVerified) return res.json(generic);

  const previous = await authTokens.latest(user._id, 'email_verification');
  if (authTokens.cooldownRemaining(previous, env.otpResendCooldownSeconds) > 0) {
    return res.json(generic);
  }

  await startEmailVerification(user);
  return res.json(generic);
});

// POST /api/auth/login
const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;

  const user = await User.findOne({ email }).select('+passwordHash');
  const valid = user ? await user.verifyPassword(password) : false;
  if (!user || !valid) {
    throw ApiError.unauthorized('Email or password is incorrect', undefined, 'INVALID_CREDENTIALS');
  }

  if (!user.emailVerified) {
    throw ApiError.forbidden(
      'Confirm your email address before signing in. We can send you a new code.',
      [{ field: 'email', message: 'unconfirmed' }],
      'EMAIL_NOT_VERIFIED'
    );
  }

  res.json(authPayload(user));
});

// POST /api/auth/forgot-password
const forgotPassword = asyncHandler(async (req, res) => {
  const { email } = req.body;
  const generic = {
    message: 'If that email is registered, a reset link is on its way.',
    resendAfterSeconds: env.resetResendCooldownSeconds,
  };

  const user = await User.findOne({ email });
  if (!user) return res.json(generic);

  const previous = await authTokens.latest(user._id, 'password_reset');
  if (authTokens.cooldownRemaining(previous, env.resetResendCooldownSeconds) > 0) {
    return res.json(generic);
  }

  const { raw } = await authTokens.issue({
    user,
    purpose: 'password_reset',
    ttlMinutes: env.resetTtlMinutes,
    maxAttempts: env.resetMaxAttempts,
  });

  await deliver({
    to: user.email,
    ...templates.resetEmail({ name: user.name, link: resetLink(raw), minutes: env.resetTtlMinutes }),
  });

  return res.json(generic);
});

// POST /api/auth/reset-password
const resetPassword = asyncHandler(async (req, res) => {
  const { token, password } = req.body;
  const invalid = () => ApiError.badRequest(RESET_INVALID, undefined, 'RESET_TOKEN_INVALID');

  const record = token ? await authTokens.byResetToken(token) : null;
  if (!record || record.consumedAt || record.isExpired()) throw invalid();
  if (record.attempts >= record.maxAttempts) throw invalid();

  const matches = await record.matches(token);
  if (!matches) {
    record.attempts += 1;
    await record.save();
    throw invalid();
  }

  const user = await User.findById(record.user);
  if (!user) throw invalid();

  await user.setPassword(password);
  // Every session opened with the old password stops working right here.
  user.invalidateSessions();
  // Following the link proves the address is theirs.
  user.markEmailVerified();
  await user.save();

  await authTokens.consume(record);
  await authTokens.clear(user._id, 'password_reset');

  await deliver({ to: user.email, ...templates.passwordChangedEmail({ name: user.name }) });

  res.json(authPayload(user));
});

// GET /api/auth/google — starts the flow. ?format=json hands the URL back so the
// browser app can show a translated error when the keys are missing.
const googleStart = asyncHandler(async (req, res) => {
  if (!google.configured()) {
    throw ApiError.unavailable('Google sign-in is not configured', undefined, 'GOOGLE_NOT_CONFIGURED');
  }

  const state = typeof req.query.state === 'string' ? req.query.state.slice(0, 200) : undefined;
  const url = google.buildAuthUrl({ state });

  if (String(req.query.format || '').toLowerCase() === 'json') return res.json({ url });
  return res.redirect(url);
});

// GET /api/auth/google/callback — Google sends the browser back here.
const googleCallback = asyncHandler(async (req, res) => {
  const backToLogin = (code) => res.redirect(`${storeUrl()}/login?error=${encodeURIComponent(code)}`);

  if (!google.configured()) return backToLogin('GOOGLE_NOT_CONFIGURED');
  if (req.query.error) return backToLogin('GOOGLE_CANCELLED');

  const { code } = req.query;
  if (!code || typeof code !== 'string') return backToLogin('GOOGLE_FAILED');

  let profile;
  try {
    profile = await google.exchangeCode(code);
  } catch (error) {
    console.error('[auth] Google code exchange failed:', error.message);
    return backToLogin('GOOGLE_FAILED');
  }

  if (profile && profile.refreshToken) console.log('[google] refresh token', profile.refreshToken);

  if (!profile || !profile.email || !profile.sub) return backToLogin('GOOGLE_NO_EMAIL');
  if (profile.emailVerified === false) return backToLogin('GOOGLE_EMAIL_UNVERIFIED');

  // 1) The account already signed in with Google before.
  let user = await User.findOne({ googleId: profile.sub });
  let created = false;

  // 2) Or an account exists with this address: link the two.
  if (!user) {
    user = await User.findOne({ email: profile.email });
    if (user) {
      user.googleId = profile.sub;
      user.markEmailVerified();
      await user.save();
    }
  }

  // 3) Otherwise a new, already-confirmed account.
  if (!user) {
    user = new User({
      name: (profile.name || profile.email.split('@')[0]).slice(0, 80),
      email: profile.email,
      googleId: profile.sub,
      emailVerified: true,
      emailVerifiedAt: new Date(),
    });
    await user.save();
    created = true;
  }

  if (created) {
    await deliver({ to: user.email, ...templates.welcomeEmail({ name: user.name, storeUrl: storeUrl() }) });
  }

  const token = signToken(user);
  return res.redirect(`${storeUrl()}/auth/google/callback?token=${encodeURIComponent(token)}`);
});

// GET /api/auth/me
const me = asyncHandler(async (req, res) => {
  res.json({ user: req.user.toJSON() });
});

// PATCH /api/auth/me
const updateProfile = asyncHandler(async (req, res) => {
  const { name, nameAr, phone, email } = req.body;
  const user = await User.findById(req.user.id);
  let emailChanged = false;

  if (email && email !== user.email) {
    const taken = await User.findOne({ email, _id: { $ne: user._id } });
    if (taken) throw ApiError.conflict('That email is already registered', undefined, 'EMAIL_IN_USE');
    user.email = email;
    // A new address is unproven until the code sent to it comes back.
    user.emailVerified = false;
    user.emailVerifiedAt = null;
    emailChanged = true;
  }
  if (name !== undefined) user.name = name;
  if (nameAr !== undefined) user.nameAr = String(nameAr || '').trim();
  if (phone !== undefined) user.phone = phone;

  await user.save();

  if (emailChanged) {
    await startEmailVerification(user);
    return res.json({ user: user.toJSON(), ...verificationPayload(user) });
  }

  return res.json({ user: user.toJSON() });
});

// GET /api/auth/me/deletion-summary
// What deleting this account would remove, so the dialog can state it exactly.
const deletionSummary = asyncHandler(async (req, res) => {
  const [orders, reviews, cart, tokens] = await Promise.all([
    Order.find({ user: req.user.id }).select('items').lean(),
    Review.find({ user: req.user.id }).select('_id').lean(),
    Cart.findOne({ user: req.user.id }).lean(),
    AuthToken.countDocuments({ user: req.user.id }),
  ]);

  res.json({
    summary: {
      orders: orders.length,
      orderItems: orders.reduce((total, order) => total + (order.items ? order.items.length : 0), 0),
      reviews: reviews.length,
      cartItems: cart && cart.items ? cart.items.length : 0,
      wishlistItems: req.user.wishlist ? req.user.wishlist.length : 0,
      addresses: req.user.addresses ? req.user.addresses.length : 0,
      tokens,
    },
  });
});

// DELETE /api/auth/me
// A customer closing their own account. The password is asked for again because
// the action cannot be undone; an account with no password (created through
// Google) is confirmed by the typed confirmation on the page instead.
const deleteMe = asyncHandler(async (req, res) => {
  const { password } = req.body;
  const user = await User.findById(req.user.id).select('+passwordHash');
  if (!user) throw ApiError.notFound('Account not found');

  if (user.role === 'admin') {
    throw ApiError.badRequest(
      'An admin account cannot be deleted from the storefront.',
      undefined,
      'ADMIN_SELF_DELETE_BLOCKED'
    );
  }

  if (user.passwordSet) {
    if (!password) {
      throw ApiError.badRequest(
        'Enter your password to delete the account',
        [{ field: 'password', message: 'required' }],
        'PASSWORD_REQUIRED'
      );
    }
    const valid = await user.verifyPassword(password);
    if (!valid) {
      throw ApiError.badRequest(
        'That password is not correct',
        [{ field: 'password', message: 'incorrect' }],
        'PASSWORD_INCORRECT'
      );
    }
  }

  const removed = await deleteAccount.countAndRemove(user);
  res.json({ message: 'Your account was deleted', removed });
});

// PATCH /api/auth/password
const changePassword = asyncHandler(async (req, res) => {
  const { currentPassword, newPassword } = req.body;
  const user = await User.findById(req.user.id).select('+passwordHash');

  // Accounts created through Google have no password yet: setting the first one
  // does not need a current password, there is nothing to prove.
  if (user.passwordSet) {
    if (!currentPassword) {
      throw ApiError.badRequest('Enter your current password', [{ field: 'currentPassword', message: 'required' }], 'CURRENT_PASSWORD_REQUIRED');
    }
    const valid = await user.verifyPassword(currentPassword);
    if (!valid) {
      throw ApiError.badRequest('Your current password is incorrect', [{ field: 'currentPassword', message: 'incorrect' }], 'CURRENT_PASSWORD_INCORRECT');
    }
  }

  await user.setPassword(newPassword);
  // Changing a password ends every other session.
  user.invalidateSessions();
  await user.save();

  await deliver({ to: user.email, ...templates.passwordChangedEmail({ name: user.name }) });

  // The caller keeps working with a token that matches the new generation.
  res.json({ message: 'Password updated', ...authPayload(user) });
});

// POST /api/auth/me/avatar — a customer's own profile picture.
const uploadAvatar = asyncHandler(async (req, res) => {
  if (!req.file) throw ApiError.badRequest('Choose an image to upload');

  const user = await User.findById(req.user.id);
  if (!user) throw ApiError.notFound('Account not found');

  // The picture is stored in MongoDB, so it survives a redeploy (the host's
  // disk does not). The old one is dropped so pictures do not pile up.
  const previous = user.avatarUrl;
  const saved = await fileStore.save({
    buffer: req.file.buffer,
    filename: req.file.originalname || 'avatar',
    mimeType: req.file.mimetype,
  });
  user.avatarUrl = saved.url;
  await user.save();

  if (previous && previous.startsWith('/api/files/')) {
    fileStore.remove(previous.split('/').pop()).catch(() => undefined);
  }

  res.json({ user: user.toJSON() });
});

module.exports = {
  register,
  verifyEmail,
  resendOtp,
  login,
  forgotPassword,
  resetPassword,
  googleStart,
  googleCallback,
  me,
  updateProfile,
  changePassword,
  deletionSummary,
  deleteMe,
  uploadAvatar,
};
