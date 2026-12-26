'use strict';

const mongoose = require('mongoose');

/**
 * Small key/value store for runtime settings that must survive a restart
 * without living in the environment, such as the mail refresh token.
 */
const settingSchema = new mongoose.Schema(
  {
    key: { type: String, required: true, unique: true, trim: true },
    value: { type: String, default: '' },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Setting', settingSchema);
