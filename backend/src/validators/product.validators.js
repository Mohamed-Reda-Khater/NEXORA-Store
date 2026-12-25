'use strict';

const { body, param, query } = require('express-validator');

function productBodyRules(isUpdate = false) {
  const req = (chain) => (isUpdate ? chain.optional() : chain);
  return [
    req(body('name').trim().notEmpty().withMessage('Product name is required').isLength({ max: 140 })),
    req(body('description').trim().notEmpty().withMessage('Description is required').isLength({ max: 4000 })),
    req(body('category').isMongoId().withMessage('Choose a category')),
    req(body('price').isFloat({ min: 0 }).withMessage('Price must be a positive number').toFloat()),
    body('compareAtPrice')
      .optional({ values: 'null' })
      .isFloat({ min: 0 })
      .withMessage('Compare-at price must be a positive number')
      .toFloat(),
    body('stock').optional().isInt({ min: 0 }).withMessage('Stock must be 0 or more').toInt(),
    body('brand').optional({ values: 'falsy' }).trim().isLength({ max: 60 }),
    body('sku').optional({ values: 'falsy' }).trim().isLength({ max: 40 }),
    body('images').optional().isArray({ max: 6 }).withMessage('Up to 6 images per product'),
    body('images.*').optional().isString().trim(),
    body('isActive').optional().isBoolean().toBoolean(),
  ];
}

const createProductRules = productBodyRules(false);
const updateProductRules = productBodyRules(true);

const productIdRule = [param('id').isMongoId().withMessage('Unknown product')];
const productSlugRule = [param('slug').trim().notEmpty().withMessage('Unknown product')];

const listProductsRules = [
  query('page').optional().isInt({ min: 1 }).toInt(),
  query('limit').optional().isInt({ min: 1, max: 60 }).toInt(),
  query('minPrice').optional({ values: 'falsy' }).isFloat({ min: 0 }).toFloat(),
  query('maxPrice').optional({ values: 'falsy' }).isFloat({ min: 0 }).toFloat(),
  query('sort').optional().isIn(['newest', 'price-asc', 'price-desc', 'rating', 'name']),
];

module.exports = {
  createProductRules,
  updateProductRules,
  productIdRule,
  productSlugRule,
  listProductsRules,
};
