'use strict';

const mongoose = require('mongoose');
const slugify = require('../utils/slugify');

const productSchema = new mongoose.Schema(
  {
    name: { type: String, required: [true, 'Product name is required'], trim: true, maxlength: 140 },
    // Arabic copy is optional: the shop falls back to the English name when it is empty.
    nameAr: { type: String, trim: true, maxlength: 140, default: '' },
    slug: { type: String, unique: true, index: true, lowercase: true, trim: true },
    description: { type: String, required: [true, 'Description is required'], trim: true, maxlength: 4000 },
    descriptionAr: { type: String, trim: true, maxlength: 4000, default: '' },
    brand: { type: String, trim: true, maxlength: 60, default: '' },
    category: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Category',
      required: [true, 'Category is required'],
      index: true,
    },
    price: { type: Number, required: [true, 'Price is required'], min: [0, 'Price cannot be negative'] },
    compareAtPrice: { type: Number, min: 0, default: null },
    images: { type: [String], default: [] },
    // Provenance for the photography used on the product page.
    photoCredit: { type: String, trim: true, default: '' },
    photoSource: { type: String, trim: true, default: '' },
    stock: { type: Number, required: true, min: [0, 'Stock cannot be negative'], default: 0 },
    sku: { type: String, trim: true, maxlength: 40, default: '' },
    isActive: { type: Boolean, default: true, index: true },
    ratingAverage: { type: Number, default: 0, min: 0, max: 5 },
    ratingCount: { type: Number, default: 0, min: 0 },
  },
  { timestamps: true, toJSON: { virtuals: true } }
);

productSchema.index({ name: 'text', description: 'text', brand: 'text' });
productSchema.index({ price: 1 });

// The slug is set once so product links keep working after a rename.
productSchema.pre('validate', function setSlug(next) {
  if (!this.slug && this.name) this.slug = slugify(this.name);
  next();
});

productSchema.virtual('inStock').get(function inStock() {
  return this.stock > 0;
});

module.exports = mongoose.model('Product', productSchema);
