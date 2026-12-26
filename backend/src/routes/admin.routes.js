'use strict';

const express = require('express');
const admin = require('../controllers/admin.controller');
const returnController = require('../controllers/return.controller');
const uploadController = require('../controllers/upload.controller');
const mailController = require('../controllers/mail.controller');
const validate = require('../middleware/validate');
const { authenticate, restrictTo } = require('../middleware/auth');
const { upload } = require('../middleware/upload');
const {
  createProductRules,
  updateProductRules,
  productIdRule,
} = require('../validators/product.validators');
const {
  createCategoryRules,
  updateCategoryRules,
  categoryIdRule,
} = require('../validators/category.validators');
const { orderIdRule, updateStatusRules } = require('../validators/order.validators');
const { customerIdRule } = require('../validators/user.validators');

const router = express.Router();

// Every admin endpoint requires a valid token AND the admin role, checked server-side.
router.use(authenticate, restrictTo('admin'));

router.get('/stats', admin.getStats);

router.get('/products', admin.listProducts);
router.get('/products/:id', productIdRule, validate, admin.getProduct);
router.post('/products', createProductRules, validate, admin.createProduct);
router.patch('/products/:id', productIdRule, updateProductRules, validate, admin.updateProduct);
router.delete('/products/:id', productIdRule, validate, admin.deleteProduct);

router.get('/categories', admin.listCategories);
router.post('/categories', createCategoryRules, validate, admin.createCategory);
router.patch('/categories/:id', categoryIdRule, updateCategoryRules, validate, admin.updateCategory);
router.delete('/categories/:id', categoryIdRule, validate, admin.deleteCategory);

router.get('/orders', admin.listOrders);
router.get('/orders/:id', orderIdRule, validate, admin.getOrder);
router.patch('/orders/:id/status', orderIdRule, updateStatusRules, validate, admin.updateOrderStatus);

// Returns requested by customers.
router.get('/returns', returnController.list);
router.patch('/returns/:id', returnController.updateStatus);

router.get('/customers', admin.listCustomers);
router.delete('/customers/:id', customerIdRule, validate, admin.deleteCustomer);

router.post('/uploads', upload.single('image'), uploadController.uploadImage);

// Mail transport: the Gmail refresh token lives in Mongo, not the environment.
router.get('/mail/status', mailController.tokenStatus);
router.post('/mail/refresh-token', mailController.saveRefreshToken);
router.post('/mail/script-url', mailController.saveScriptUrl);

module.exports = router;
