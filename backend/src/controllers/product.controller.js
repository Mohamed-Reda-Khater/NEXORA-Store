'use strict';

const mongoose = require('mongoose');
const Product = require('../models/Product');
const Category = require('../models/Category');
const Review = require('../models/Review');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { arabicAwareRegex } = require('../utils/searchRegex');

const SORTS = {
  newest: { createdAt: -1 },
  'price-asc': { price: 1 },
  'price-desc': { price: -1 },
  rating: { ratingAverage: -1, ratingCount: -1 },
  name: { name: 1 },
};

const CARD_FIELDS =
  'name nameAr slug price compareAtPrice images stock brand ratingAverage ratingCount category';

function escapeRegex(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

// GET /api/products?q=&category=&minPrice=&maxPrice=&sort=&page=&limit=
const listProducts = asyncHandler(async (req, res) => {
  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(60, Math.max(1, Number(req.query.limit) || 12));
  const filter = { isActive: true };

  if (req.query.q) {
    const term = arabicAwareRegex(req.query.q);
    if (term) filter.$or = [{ name: term }, { nameAr: term }, { brand: term }, { description: term }];
  }

  if (req.query.category) {
    const category = await Category.findOne({
      $or: [
        ...(mongoose.isValidObjectId(req.query.category) ? [{ _id: req.query.category }] : []),
        { slug: String(req.query.category) },
      ],
    }).select('_id');
    if (!category) {
      return res.json({
        items: [],
        pagination: { page, limit, total: 0, totalPages: 0, hasNext: false, hasPrev: false },
      });
    }
    filter.category = category._id;
  }

  if (req.query.minPrice !== undefined || req.query.maxPrice !== undefined) {
    filter.price = {};
    if (req.query.minPrice !== undefined) filter.price.$gte = Number(req.query.minPrice);
    if (req.query.maxPrice !== undefined) filter.price.$lte = Number(req.query.maxPrice);
  }

  if (req.query.inStock === 'true') filter.stock = { $gt: 0 };

  const sort = SORTS[req.query.sort] || SORTS.newest;

  const [items, total] = await Promise.all([
    Product.find(filter)
      .select(CARD_FIELDS)
      .populate('category', 'name nameAr slug')
      .sort(sort)
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    Product.countDocuments(filter),
  ]);

  res.json({
    items,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
      hasNext: page * limit < total,
      hasPrev: page > 1,
    },
  });
});

// GET /api/products/:slug
const getProductBySlug = asyncHandler(async (req, res) => {
  const product = await Product.findOne({ slug: req.params.slug, isActive: true })
    .populate('category', 'name nameAr slug')
    .lean();
  if (!product) throw ApiError.notFound('Product not found');
  res.json({ product });
});

// GET /api/products/:slug/related
const getRelatedProducts = asyncHandler(async (req, res) => {
  const product = await Product.findOne({ slug: req.params.slug, isActive: true }).select('category').lean();
  if (!product) throw ApiError.notFound('Product not found');

  const items = await Product.find({
    _id: { $ne: product._id },
    category: product.category,
    isActive: true,
  })
    .select(CARD_FIELDS)
    .sort({ ratingAverage: -1, createdAt: -1 })
    .limit(4)
    .lean();

  res.json({ items });
});

// GET /api/products/:slug/reviews
const getProductReviews = asyncHandler(async (req, res) => {
  const product = await Product.findOne({ slug: req.params.slug }).select('_id').lean();
  if (!product) throw ApiError.notFound('Product not found');

  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(30, Math.max(1, Number(req.query.limit) || 6));

  const [items, total, distribution] = await Promise.all([
    Review.find({ product: product._id })
      .populate('user', 'name')
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    Review.countDocuments({ product: product._id }),
    Review.aggregate([
      { $match: { product: product._id } },
      { $group: { _id: '$rating', count: { $sum: 1 } } },
    ]),
  ]);

  const summary = [1, 2, 3, 4, 5].reduce(
    (acc, star) => {
      const found = distribution.find((d) => d._id === star);
      acc[star] = found ? found.count : 0;
      return acc;
    },
    { total }
  );

  res.json({
    items: items.map((review) => ({
      _id: review._id,
      rating: review.rating,
      title: review.title,
      comment: review.comment,
      createdAt: review.createdAt,
      user: review.user ? { _id: review.user._id, name: review.user.name } : null,
    })),
    pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
    summary,
  });
});

// Shared filter builder so the list and the facets agree on what is being filtered.
async function buildFilter(query, skip = []) {
  const filter = { isActive: true };

  if (query.q && !skip.includes('q')) {
    const term = new RegExp(escapeRegex(String(query.q).trim()), 'i');
    filter.$or = [{ name: term }, { nameAr: term }, { brand: term }, { description: term }];
  }

  if (query.category && !skip.includes('category')) {
    const category = await Category.findOne({
      $or: [
        ...(mongoose.isValidObjectId(query.category) ? [{ _id: query.category }] : []),
        { slug: String(query.category) },
      ],
    }).select('_id');
    // An unknown category matches nothing, which is what the shop shows.
    filter.category = category ? category._id : new mongoose.Types.ObjectId();
  }

  if ((query.minPrice !== undefined || query.maxPrice !== undefined) && !skip.includes('price')) {
    filter.price = {};
    if (query.minPrice !== undefined && query.minPrice !== '') filter.price.$gte = Number(query.minPrice);
    if (query.maxPrice !== undefined && query.maxPrice !== '') filter.price.$lte = Number(query.maxPrice);
  }

  if (query.inStock === 'true' && !skip.includes('stock')) filter.stock = { $gt: 0 };

  return filter;
}

// GET /api/products/facets?q=&category=&minPrice=&maxPrice=&inStock=
// Counts for the filter panel. Each facet ignores its own dimension so the
// numbers show what you would get if you switched to that option.
const getFacets = asyncHandler(async (req, res) => {
  const [total, byCategory, inStock, priceRange, categories] = await Promise.all([
    Product.countDocuments(await buildFilter(req.query)),
    Product.aggregate([
      { $match: await buildFilter(req.query, ['category']) },
      { $group: { _id: '$category', count: { $sum: 1 } } },
    ]),
    Product.countDocuments(await buildFilter(req.query, ['stock']).then((f) => ({ ...f, stock: { $gt: 0 } }))),
    Product.aggregate([
      { $match: await buildFilter(req.query, ['price']) },
      { $group: { _id: null, min: { $min: '$price' }, max: { $max: '$price' } } },
    ]),
    Category.find({ isActive: true }).sort({ name: 1 }).select('name nameAr slug').lean(),
  ]);

  const countMap = new Map(byCategory.map((row) => [String(row._id), row.count]));
  const range = priceRange[0] || { min: 0, max: 0 };

  res.json({
    total,
    inStockCount: inStock,
    price: { min: range.min || 0, max: range.max || 0 },
    categories: categories.map((category) => ({
      _id: category._id,
      slug: category.slug,
      name: category.name,
      nameAr: category.nameAr || '',
      count: countMap.get(String(category._id)) || 0,
    })),
  });
});

module.exports = {
  listProducts,
  getFacets,
  getProductBySlug,
  getRelatedProducts,
  getProductReviews,
};
