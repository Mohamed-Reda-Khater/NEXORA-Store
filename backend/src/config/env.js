'use strict';

const path = require('path');
const dotenv = require('dotenv');

dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const nodeEnv = process.env.NODE_ENV || 'development';
const isProduction = nodeEnv === 'production';

function requiredInProduction(name, fallback) {
  const value = process.env[name];
  if (value && value.trim() !== '') return value.trim();
  if (isProduction) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return fallback;
}

const env = {
  nodeEnv,
  isProduction,
  port: Number(process.env.PORT || 4000),
  mongoUri: requiredInProduction('MONGODB_URI', 'mongodb://127.0.0.1:27017/store'),
  jwtSecret: requiredInProduction('JWT_SECRET', 'dev-only-insecure-secret-change-me'),
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  clientOrigin: process.env.CLIENT_ORIGIN || 'http://localhost:4200',
  currency: process.env.CURRENCY || 'EGP',
  shippingFee: Number(process.env.SHIPPING_FEE || 60),
  freeShippingThreshold: Number(process.env.FREE_SHIPPING_THRESHOLD || 1500),
  uploadDir: process.env.UPLOAD_DIR || 'uploads',
  maxUploadBytes: Number(process.env.MAX_UPLOAD_MB || 5) * 1024 * 1024,

  // Mail. "console" prints the code to the server log so the flow works with no
  // credentials; "smtp" needs the SMTP_* variables below.
  mailMode: (process.env.MAIL_MODE || 'console').toLowerCase(),
  mailFrom: process.env.MAIL_FROM || 'NEXORA <no-reply@nexora.local>',
  smtpHost: process.env.SMTP_HOST || '',
  smtpPort: Number(process.env.SMTP_PORT || 587),
  smtpSecure: String(process.env.SMTP_SECURE || '').toLowerCase() === 'true' || Number(process.env.SMTP_PORT) === 465,
  smtpUser: process.env.SMTP_USER || '',
  smtpPass: process.env.SMTP_PASS || '',

  // Email verification codes
  otpTtlMinutes: Number(process.env.OTP_TTL_MINUTES || 10),
  otpMaxAttempts: Number(process.env.OTP_MAX_ATTEMPTS || 5),
  otpResendCooldownSeconds: Number(process.env.OTP_RESEND_COOLDOWN_SECONDS || 60),

  // Password reset links
  resetTtlMinutes: Number(process.env.RESET_TOKEN_TTL_MINUTES || 60),
  resetMaxAttempts: Number(process.env.RESET_MAX_ATTEMPTS || 5),
  resetResendCooldownSeconds: Number(process.env.RESET_RESEND_COOLDOWN_SECONDS || 60),

  // Google sign-in. Both values come from the Google Cloud console; when they
  // are absent the endpoints answer with a "not configured" error.
  googleClientId: process.env.GOOGLE_CLIENT_ID || '',
  googleClientSecret: process.env.GOOGLE_CLIENT_SECRET || '',
  googleRedirectUri: process.env.GOOGLE_REDIRECT_URI || 'http://localhost:4000/api/auth/google/callback',

  // Stripe card payments. Every value is optional: with no secret key the card
  // method stays hidden and the API answers with a "not configured" error,
  // exactly like Google sign-in above. Boot never depends on these.
  stripeSecretKey: process.env.STRIPE_SECRET_KEY || '',
  stripePublishableKey: process.env.STRIPE_PUBLISHABLE_KEY || '',
  stripeWebhookSecret: process.env.STRIPE_WEBHOOK_SECRET || '',
  stripeCurrency: (process.env.STRIPE_CURRENCY || 'egp').toLowerCase(),

  // Contact form. CONTACT_EMAIL wins, ADMIN_EMAIL is the fallback, and with
  // neither set the message goes to the address in MAIL_FROM.
  contactEmail: process.env.CONTACT_EMAIL || '',
  adminEmail: process.env.ADMIN_EMAIL || '',
  contactRateLimitWindowMinutes: Number(process.env.CONTACT_RATE_LIMIT_WINDOW_MINUTES || 15),
  contactRateLimitMax: Number(process.env.CONTACT_RATE_LIMIT_MAX || 5),

  // Throttling for the code endpoints (per client, per window).
  otpRateLimitWindowMinutes: Number(process.env.OTP_RATE_LIMIT_WINDOW_MINUTES || 15),
  otpRateLimitMax: Number(process.env.OTP_RATE_LIMIT_MAX || 12),
  forgotRateLimitMax: Number(process.env.FORGOT_RATE_LIMIT_MAX || 8),
};

if (!isProduction && env.mailMode !== 'smtp') {
  // Console mode is the fallback that makes the account flows work with no
  // credentials: the message is printed to this log instead of being sent.
  console.warn('[config] MAIL_MODE is not "smtp": emails are printed to this log, not delivered.');
}

if (!isProduction && env.jwtSecret.startsWith('dev-only')) {
  // Keeps local development friction low without hiding the problem in production.
  console.warn('[config] Using the development JWT secret. Set JWT_SECRET before deploying.');
}

module.exports = env;
