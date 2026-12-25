'use strict';

const Category = require('../models/Category');
const Product = require('../models/Product');
const asyncHandler = require('../utils/asyncHandler');

// GET /api/categories
const listCategories = asyncHandler(async (_req, res) => {
  const [categories, counts] = await Promise.all([
    Category.find({ isActive: true }).sort({ name: 1 }).lean(),
    Product.aggregate([
      { $match: { isActive: true } },
      { $group: { _id: '$category', productCount: { $sum: 1 } } },
    ]),
  ]);

  const countMap = new Map(counts.map((c) => [String(c._id), c.productCount]));
  res.json({
    items: categories.map((category) => ({
      ...category,
      productCount: countMap.get(String(category._id)) || 0,
    })),
  });
});

module.exports = { listCategories };
