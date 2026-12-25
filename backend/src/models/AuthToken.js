'use strict';

const mongoose = require('mongoose');
const bcrypt = require('bcrypt');

const SALT_ROUNDS = 10;

/**
 * One short-lived secret, either the 6-digit code that confirms an email
 * address or the long random token behind a password reset link.
 *
 * Only a hash is stored. `lookupHash` is a fast SHA-256 of the secret so a
 * reset link can be found without scanning rows; `codeHash` is the slow bcrypt
 * hash the secret is actually checked against.
 */
const authTokenSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    email: { type: String, lowercase: true, trim: true, required: true },
    purpose: {
      type: String,
      enum: ['email_verification', 'password_reset'],
      required: true,
      index: true,
    },
    codeHash: { type: String, required: true, select: false },
    lookupHash: { type: String, default: undefined, index: true },
    attempts: { type: Number, default: 0 },
    maxAttempts: { type: Number, default: 5 },
    sentAt: { type: Date, default: () => new Date() },
    expiresAt: { type: Date, required: true },
    consumedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

authTokenSchema.index({ user: 1, purpose: 1, createdAt: -1 });

authTokenSchema.methods.setSecret = async function setSecret(secret) {
  this.codeHash = await bcrypt.hash(secret, SALT_ROUNDS);
};

authTokenSchema.methods.matches = function matches(secret) {
  return bcrypt.compare(String(secret), this.codeHash);
};

authTokenSchema.methods.isExpired = function isExpired(now = new Date()) {
  return this.expiresAt.getTime() <= now.getTime();
};

authTokenSchema.methods.isUsable = function isUsable(now = new Date()) {
  return !this.consumedAt && !this.isExpired(now) && this.attempts < this.maxAttempts;
};

module.exports = mongoose.model('AuthToken', authTokenSchema);
