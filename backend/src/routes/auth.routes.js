'use strict';

const express = require('express');
const controller = require('../controllers/auth.controller');
const validate = require('../middleware/validate');
const { authenticate } = require('../middleware/auth');
const { avatarUpload } = require('../middleware/upload');
const rateLimit = require('../middleware/rateLimit');
const env = require('../config/env');
const {
  registerRules,
  verifyEmailRules,
  resendOtpRules,
  loginRules,
  forgotPasswordRules,
  resetPasswordRules,
  updateProfileRules,
  changePasswordRules,
  deleteAccountRules,
} = require('../validators/auth.validators');

const router = express.Router();

const codeWindowMs = env.otpRateLimitWindowMinutes * 60 * 1000;
const perAddress = (req) => `${req.ip}|${String(req.body && req.body.email ? req.body.email : '').toLowerCase()}`;

// Signup and the code endpoints are the ones worth throttling: each of them
// sends mail or checks a secret, and none of them should be cheap to hammer.
const registerLimit = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: 20,
  message: 'Too many accounts from this connection. Please try again later.',
});

const verifyLimit = rateLimit({ windowMs: codeWindowMs, max: env.otpRateLimitMax, key: perAddress });

const resendLimit = rateLimit({
  windowMs: Math.max(60, env.otpResendCooldownSeconds) * 1000,
  max: 1,
  key: perAddress,
  message: 'A code was just sent. Please wait a moment before asking for another.',
});

const forgotLimit = rateLimit({
  windowMs: codeWindowMs,
  max: env.forgotRateLimitMax,
  message: 'Too many reset requests. Please wait a few minutes.',
});

const resetLimit = rateLimit({ windowMs: codeWindowMs, max: 20, key: perAddress });

router.post('/register', registerLimit, registerRules, validate, controller.register);
router.post('/verify-email', verifyLimit, verifyEmailRules, validate, controller.verifyEmail);
router.post('/resend-otp', resendLimit, resendOtpRules, validate, controller.resendOtp);
router.post('/login', loginRules, validate, controller.login);
router.post('/forgot-password', forgotLimit, forgotPasswordRules, validate, controller.forgotPassword);
router.post('/reset-password', resetLimit, resetPasswordRules, validate, controller.resetPassword);

router.get('/google', controller.googleStart);
router.get('/google/callback', controller.googleCallback);

router.get('/me', authenticate, controller.me);
router.patch('/me', authenticate, updateProfileRules, validate, controller.updateProfile);
router.patch('/password', authenticate, changePasswordRules, validate, controller.changePassword);
router.post('/me/avatar', authenticate, avatarUpload.single('avatar'), controller.uploadAvatar);
router.get('/me/deletion-summary', authenticate, controller.deletionSummary);
router.delete('/me', authenticate, deleteAccountRules, validate, controller.deleteMe);

module.exports = router;
