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
    // A lean() read hands back a BSON Binary, not a Node Buffer. Sending that
    // straight to res.send() makes Express JSON-encode it into base64 text while
    // the image Content-Type stays on, so the browser gets a "JPEG" it cannot
    // decode. Convert to a real Buffer first.
    const raw = file.data;
    const bytes = Buffer.isBuffer(raw) ? raw : Buffer.from(raw.buffer || raw.value?.() || raw);
    res.set('Content-Type', file.mimeType);
    res.set('Cache-Control', 'public, max-age=31536000, immutable');
    res.set('Content-Length', String(bytes.length));
    return res.send(bytes);
  })
);

module.exports = router;
