'use strict';

/**
 * Issues and checks the short-lived secrets used by the account flows.
 *
 * Email confirmation codes are 6 digits, so they are stored as a bcrypt hash
 * and can only be looked up through the account they belong to. Password reset
 * tokens are 256 random bits, so they also carry a SHA-256 lookup hash that
 * lets a reset link find its row directly.
 */
const crypto = require('crypto');
const AuthToken = require('../models/AuthToken');
const env = require('../config/env');

const OTP_LENGTH = 6;

function randomDigits(length = OTP_LENGTH) {
  let out = '';
  // crypto.randomInt is uniform; Math.random would make codes guessable.
  for (let i = 0; i < length; i += 1) out += String(crypto.randomInt(0, 10));
  return out;
}

function randomToken() {
  return crypto.randomBytes(32).toString('hex');
}

function lookupHashOf(secret) {
  return crypto.createHash('sha256').update(String(secret)).digest('hex');
}

/** Deletes every unused secret of this purpose, so only the newest one works. */
async function clear(userId, purpose) {
  await AuthToken.deleteMany({ user: userId, purpose });
}

/**
 * Creates a new secret. Returns the plain value, which is the only time it
 * exists outside the mail that carries it.
 */
async function issue({ user, purpose, ttlMinutes, maxAttempts, secret }) {
  await clear(user._id, purpose);

  const raw = secret || (purpose === 'password_reset' ? randomToken() : randomDigits());
  const record = new AuthToken({
    user: user._id,
    email: user.email,
    purpose,
    lookupHash: purpose === 'password_reset' ? lookupHashOf(raw) : undefined,
    maxAttempts: maxAttempts || (purpose === 'password_reset' ? env.resetMaxAttempts : env.otpMaxAttempts),
    expiresAt: new Date(Date.now() + ttlMinutes * 60 * 1000),
  });
  await record.setSecret(raw);
  await record.save();

  return { raw, record };
}

/** The newest live secret of a purpose for one account. */
function latest(userId, purpose) {
  return AuthToken.findOne({ user: userId, purpose, consumedAt: null })
    .sort({ createdAt: -1 })
    .select('+codeHash');
}

function byResetToken(raw) {
  return AuthToken.findOne({ purpose: 'password_reset', lookupHash: lookupHashOf(raw) }).select('+codeHash');
}

async function consume(record) {
  record.consumedAt = new Date();
  await record.save();
}

/** Seconds the caller must wait before another secret may be sent. */
function cooldownRemaining(record, cooldownSeconds) {
  if (!record || !record.sentAt) return 0;
  const readyAt = record.sentAt.getTime() + cooldownSeconds * 1000;
  return Math.max(0, Math.ceil((readyAt - Date.now()) / 1000));
}

module.exports = {
  OTP_LENGTH,
  randomDigits,
  randomToken,
  issue,
  latest,
  byResetToken,
  consume,
  clear,
  cooldownRemaining,
};
