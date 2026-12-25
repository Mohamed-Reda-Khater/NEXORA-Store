'use strict';

const mongoose = require('mongoose');
const slugify = require('../utils/slugify');

const categorySchema = new mongoose.Schema(
  {
    name: { type: String, required: [true, 'Category name is required'], trim: true, maxlength: 60 },
    nameAr: { type: String, trim: true, maxlength: 60, default: '' },
    slug: { type: String, unique: true, index: true, lowercase: true, trim: true },
    description: { type: String, trim: true, maxlength: 300, default: '' },
    descriptionAr: { type: String, trim: true, maxlength: 300, default: '' },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true, toJSON: { virtuals: true } }
);

categorySchema.pre('validate', function setSlug(next) {
  // Keep the URL in step with the name when a category is renamed.
  if ((this.isModified('name') || !this.slug) && this.name) this.slug = slugify(this.name);
  next();
});

module.exports = mongoose.model('Category', categorySchema);
