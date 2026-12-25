'use strict';

const mongoose = require('mongoose');
const bcrypt = require('bcrypt');

const SALT_ROUNDS = 10;

const addressSchema = new mongoose.Schema(
  {
    label: { type: String, trim: true, maxlength: 40, default: 'Home' },
    fullName: { type: String, required: true, trim: true, maxlength: 80 },
    phone: { type: String, required: true, trim: true, maxlength: 30 },
    street: { type: String, required: true, trim: true, maxlength: 160 },
    city: { type: String, required: true, trim: true, maxlength: 60 },
    state: { type: String, trim: true, maxlength: 60, default: '' },
    postalCode: { type: String, trim: true, maxlength: 20, default: '' },
    country: { type: String, required: true, trim: true, maxlength: 60, default: 'Egypt' },
    isDefault: { type: Boolean, default: false },
  },
  { _id: true }
);

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: [true, 'Name is required'], trim: true, maxlength: 80 },
    /**
     * Optional Arabic display name, shown instead of `name` while the shop is
     * in Arabic. Empty means "use the name above", never a blank label.
     */
    nameAr: { type: String, trim: true, maxlength: 80, default: '' },
    email: {
      type: String,
      required: [true, 'Email is required'],
      unique: true,
      lowercase: true,
      trim: true,
      index: true,
    },
    // Absent on accounts created through Google until the owner sets a password.
    passwordHash: { type: String, select: false, default: undefined },
    /** True once a password exists, so the UI knows whether to ask for the current one. */
    passwordSet: { type: Boolean, default: false },
    /** False until the emailed 6-digit code is confirmed; such an account cannot sign in. */
    emailVerified: { type: Boolean, default: false, index: true },
    emailVerifiedAt: { type: Date, default: null },
    /** Google's stable subject id, set the first time that account signs in with Google. */
    googleId: { type: String, trim: true, default: undefined, index: { unique: true, sparse: true } },
    /**
     * Bumped whenever every existing session must stop working (password reset).
     * The JWT carries the value it was signed with, and auth compares the two.
     */
    tokenVersion: { type: Number, default: 0 },
    phone: { type: String, trim: true, maxlength: 30, default: '' },
    /** Path of the uploaded profile picture, e.g. /uploads/avatars/1712-ab12.jpg. */
    avatarUrl: { type: String, trim: true, default: '' },
    role: { type: String, enum: ['customer', 'admin'], default: 'customer', index: true },
    addresses: { type: [addressSchema], default: [] },
    wishlist: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Product' }],
  },
  {
    timestamps: true,
    toJSON: {
      virtuals: true,
      transform(_doc, ret) {
        delete ret.passwordHash;
        delete ret.googleId;
        delete ret.tokenVersion;
        delete ret.__v;
        return ret;
      },
    },
  }
);

userSchema.methods.setPassword = async function setPassword(plainPassword) {
  this.passwordHash = await bcrypt.hash(plainPassword, SALT_ROUNDS);
  this.passwordSet = true;
};

userSchema.methods.verifyPassword = function verifyPassword(plainPassword) {
  // A Google-only account has no hash: every password attempt is simply wrong.
  if (!this.passwordHash) return Promise.resolve(false);
  return bcrypt.compare(plainPassword, this.passwordHash);
};

/** Confirms the address and clears any codes still waiting on it. */
userSchema.methods.markEmailVerified = function markEmailVerified() {
  this.emailVerified = true;
  this.emailVerifiedAt = this.emailVerifiedAt || new Date();
  return this;
};

/** Invalidates every JWT issued before this moment. */
userSchema.methods.invalidateSessions = function invalidateSessions() {
  this.tokenVersion = (this.tokenVersion || 0) + 1;
  return this;
};

// Only one address can be the default one.
userSchema.pre('save', function normaliseDefaultAddress(next) {
  if (this.isModified('addresses') && this.addresses.length > 0) {
    const flagged = this.addresses.filter((a) => a.isDefault);
    if (flagged.length === 0) {
      this.addresses[0].isDefault = true;
    } else if (flagged.length > 1) {
      this.addresses.forEach((a, i) => {
        a.isDefault = a.isDefault && flagged[0] === a;
        if (a === flagged[0]) a.isDefault = true;
      });
    }
  }
  next();
});

userSchema.methods.getDefaultAddress = function getDefaultAddress() {
  if (!this.addresses.length) return null;
  return this.addresses.find((a) => a.isDefault) || this.addresses[0];
};

module.exports = mongoose.model('User', userSchema);
