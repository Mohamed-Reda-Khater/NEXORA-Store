'use strict';

const mongoose = require('mongoose');

/**
 * An uploaded image kept in MongoDB rather than on the server's disk.
 *
 * Free hosts wipe the disk on every deploy, so a file written to uploads/ is
 * gone the next day and the page that showed it breaks. Storing the bytes here
 * keeps every uploaded picture alive for as long as the database lives.
 */
const storedFileSchema = new mongoose.Schema(
  {
    filename: { type: String, required: true, trim: true },
    mimeType: { type: String, required: true, trim: true },
    size: { type: Number, required: true },
    data: { type: Buffer, required: true },
  },
  { timestamps: true }
);

storedFileSchema.index({ createdAt: 1 });

module.exports = mongoose.model('StoredFile', storedFileSchema);
