'use strict';

const express = require('express');
const fileStore = require('../services/fileStore');
const asyncHandler = require('../utils/asyncHandler');

const router = express.Router();

// GET /api/files/:id — the bytes of an uploaded image, served straight from MongoDB.
router.get(
  '/:id',
  asyncHandler(async (req, res) => {
    const file = await fileStore.find(req.params.id);
    if (!file) return res.status(404).json({ error: { message: 'File not found' } });
    res.set('Content-Type', file.mimeType);
    res.set('Cache-Control', 'public, max-age=31536000, immutable');
    res.set('Content-Length', String(file.size));
    return res.send(file.data);
  })
);

module.exports = router;
