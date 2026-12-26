'use strict';

const path = require('path');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const fileStore = require('../services/fileStore');

// POST /api/admin/uploads  (multipart/form-data, field name: image)
const uploadImage = asyncHandler(async (req, res) => {
  if (!req.file) throw ApiError.badRequest('Choose an image to upload');

  const original = req.file.originalname || 'image';
  const saved = await fileStore.save({
    buffer: req.file.buffer,
    filename: path.basename(original),
    mimeType: req.file.mimetype,
  });

  res.status(201).json({
    url: saved.url,
    filename: saved.id,
    size: req.file.size,
  });
});

module.exports = { uploadImage };
