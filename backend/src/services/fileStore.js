'use strict';

const StoredFile = require('../models/StoredFile');

/**
 * Uploaded images live in MongoDB, not on disk: the free host rebuilds the
 * container on every deploy and anything written to uploads/ disappears with it.
 * The browser fetches them back through GET /api/files/:id.
 */

/** Saves the bytes of one upload and returns the public URL to show. */
async function save({ buffer, filename, mimeType }) {
  const doc = await StoredFile.create({
    filename,
    mimeType,
    size: buffer.length,
    data: buffer,
  });
  return { id: String(doc._id), url: `/api/files/${doc._id}` };
}

/** The stored image, or null when the id is unknown. `data` is always a Buffer. */
async function find(id) {
  if (!id || !/^[a-f0-9]{24}$/i.test(String(id))) return null;
  const doc = await StoredFile.findById(id).lean();
  if (!doc) return null;
  const raw = doc.data;
  return { ...doc, data: Buffer.isBuffer(raw) ? raw : Buffer.from(raw.buffer || raw.value?.() || raw) };
}

module.exports = { save, find, remove };

/** Drops one stored image (used when a picture is replaced). */
function remove(id) {
  if (!id || !/^[a-f0-9]{24}$/i.test(String(id))) return Promise.resolve();
  return StoredFile.deleteOne({ _id: id }).catch(() => undefined);
}
