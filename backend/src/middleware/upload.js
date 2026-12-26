'use strict';

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const multer = require('multer');
const env = require('../config/env');
const ApiError = require('../utils/ApiError');

const uploadRoot = path.resolve(process.cwd(), env.uploadDir);
fs.mkdirSync(uploadRoot, { recursive: true });

const ALLOWED = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
  'image/avif': '.avif',
};

const avatarRoot = path.join(uploadRoot, 'avatars');
fs.mkdirSync(avatarRoot, { recursive: true });

// Uploads are held in memory and written to MongoDB by the controller: the
// host's disk is wiped on every deploy, so nothing may depend on it.
const storage = multer.memoryStorage();

const upload = multer({
  storage,
  limits: { fileSize: env.maxUploadBytes, files: 1 },
  fileFilter: (_req, file, cb) => {
    if (!ALLOWED[file.mimetype]) {
      return cb(ApiError.badRequest('Only JPG, PNG, WEBP or AVIF images are allowed'));
    }
    return cb(null, true);
  },
});

// Profile pictures live in their own folder so they are easy to find and clear.
const avatarStorage = multer.memoryStorage();

const avatarUpload = multer({
  storage: avatarStorage,
  limits: { fileSize: env.maxUploadBytes, files: 1 },
  fileFilter: (_req, file, cb) => {
    if (!ALLOWED[file.mimetype]) {
      return cb(ApiError.badRequest('Only JPG, PNG, WEBP or AVIF images are allowed'));
    }
    return cb(null, true);
  },
});

module.exports = { upload, avatarUpload, uploadRoot, avatarRoot };
