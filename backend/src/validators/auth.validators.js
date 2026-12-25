'use strict';

const { body } = require('express-validator');

/** The password rule every screen shows: 8+ characters, a letter and a number. */
function passwordRule(field, label = 'Password') {
  return body(field)
    .isLength({ min: 8 })
    .withMessage(`${label} must be at least 8 characters`)
    .matches(/[a-zA-Z]/)
    .withMessage(`${label} must contain a letter`)
    .matches(/[0-9]/)
    .withMessage(`${label} must contain a number`);
}

const emailRule = body('email').trim().isEmail().withMessage('Enter a valid email address').normalizeEmail();

const registerRules = [
  body('name').trim().notEmpty().withMessage('Name is required').isLength({ max: 80 }),
  emailRule,
  passwordRule('password'),
  body('phone').optional({ values: 'falsy' }).trim().isLength({ max: 30 }),
];

const verifyEmailRules = [
  emailRule,
  body('code')
    .trim()
    .notEmpty()
    .withMessage('Enter the code we sent you')
    .matches(/^[0-9]{6}$/)
    .withMessage('The code is 6 digits'),
];

const resendOtpRules = [emailRule];

const loginRules = [
  emailRule,
  body('password').notEmpty().withMessage('Password is required'),
];

const forgotPasswordRules = [emailRule];

const resetPasswordRules = [
  body('token').trim().notEmpty().withMessage('The reset link is missing its token'),
  passwordRule('password', 'New password'),
];

const updateProfileRules = [
  body('name').optional().trim().notEmpty().withMessage('Name cannot be empty').isLength({ max: 80 }),
  // Optional, and an empty string is allowed: it clears the Arabic name again.
  body('nameAr').optional({ values: 'null' }).isString().trim().isLength({ max: 80 }),
  body('phone').optional({ values: 'falsy' }).trim().isLength({ max: 30 }),
  body('email').optional().trim().isEmail().withMessage('Enter a valid email address').normalizeEmail(),
];

const deleteAccountRules = [
  // Optional: a Google-only account has no password to type.
  body('password').optional({ values: 'falsy' }).isString(),
];

const changePasswordRules = [
  // Optional: an account created through Google sets its first password here.
  body('currentPassword').optional({ values: 'falsy' }).isString(),
  passwordRule('newPassword', 'New password'),
];

module.exports = {
  registerRules,
  verifyEmailRules,
  resendOtpRules,
  loginRules,
  forgotPasswordRules,
  resetPasswordRules,
  updateProfileRules,
  changePasswordRules,
  deleteAccountRules,
};
