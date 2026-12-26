'use strict';

const User = require('../models/User');
const Product = require('../models/Product');
const Category = require('../models/Category');
const Cart = require('../models/Cart');
const Order = require('../models/Order');
const Review = require('../models/Review');
const deleteAccount = require('../services/deleteAccount');
const payments = require('../services/payments');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { arabicAwareRegex } = require('../utils/searchRegex');

function escapeRegex(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

// GET /api/admin/stats
const getStats = asyncHandler(async (_req, res) => {
  const now = new Date();
  const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
  const startOfLastMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  const fourteenDaysAgo = new Date(now.getTime() - 13 * 24 * 60 * 60 * 1000);
  fourteenDaysAgo.setHours(0, 0, 0, 0);

  const [
    productCount,
    orderCount,
    customerCount,
    openOrders,
    revenueAgg,
    monthAgg,
    lastMonthAgg,
    monthOrders,
    lastMonthOrders,
    newCustomersThisMonth,
    lastMonthCustomers,
    revenueSeries,
    statusBreakdown,
    topProducts,
    lowStock,
    recentOrders,
  ] = await Promise.all([
    Product.countDocuments(),
    Order.countDocuments(),
    User.countDocuments({ role: 'customer' }),
    Order.countDocuments({ status: { $in: ['pending', 'confirmed', 'processing'] } }),
    Order.aggregate([
      { $match: { status: { $ne: 'cancelled' } } },
      { $group: { _id: null, total: { $sum: '$total' }, count: { $sum: 1 } } },
    ]),
    Order.aggregate([
      { $match: { status: { $ne: 'cancelled' }, placedAt: { $gte: startOfMonth } } },
      { $group: { _id: null, total: { $sum: '$total' }, count: { $sum: 1 } } },
    ]),
    Order.aggregate([
      {
        $match: {
          status: { $ne: 'cancelled' },
          placedAt: { $gte: startOfLastMonth, $lt: startOfMonth },
        },
      },
      { $group: { _id: null, total: { $sum: '$total' }, count: { $sum: 1 } } },
    ]),
    Order.countDocuments({ placedAt: { $gte: startOfMonth } }),
    Order.countDocuments({ placedAt: { $gte: startOfLastMonth, $lt: startOfMonth } }),
    User.countDocuments({ role: 'customer', createdAt: { $gte: startOfMonth } }),
    User.countDocuments({ role: 'customer', createdAt: { $gte: startOfLastMonth, $lt: startOfMonth } }),
    Order.aggregate([
      { $match: { status: { $ne: 'cancelled' }, placedAt: { $gte: fourteenDaysAgo } } },
      {
        $group: {
          _id: { $dateToString: { format: '%Y-%m-%d', date: '$placedAt' } },
          total: { $sum: '$total' },
          orders: { $sum: 1 },
        },
      },
      { $sort: { _id: 1 } },
    ]),
    Order.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
    Order.aggregate([
      { $match: { status: { $ne: 'cancelled' } } },
      { $unwind: '$items' },
      {
        $group: {
          _id: '$items.product',
          name: { $first: '$items.name' },
          nameAr: { $first: '$items.nameAr' },
          image: { $first: '$items.image' },
          units: { $sum: '$items.quantity' },
          revenue: { $sum: '$items.lineTotal' },
        },
      },
      { $sort: { revenue: -1 } },
      { $limit: 5 },
    ]),
    Product.find({ stock: { $lte: 3 } })
      .select('name nameAr stock images price')
      .sort({ stock: 1 })
      .limit(5)
      .lean(),
    Order.find()
      .select('orderNumber status paymentStatus total currency placedAt user')
      .populate('user', 'name nameAr email')
      .sort({ placedAt: -1 })
      .limit(6)
      .lean(),
  ]);

  const revenue = revenueAgg[0] ? Math.round(revenueAgg[0].total * 100) / 100 : 0;
  const revenueThisMonth = monthAgg[0] ? Math.round(monthAgg[0].total * 100) / 100 : 0;
  const revenueLastMonth = lastMonthAgg[0] ? Math.round(lastMonthAgg[0].total * 100) / 100 : 0;
  const paidOrders = revenueAgg[0] ? revenueAgg[0].count : 0;

  const percentChange = (current, previous) => {
    // Nothing to compare against: the dashboard shows this as "new" rather
    // than inventing a +100% jump.
    if (!previous) return current > 0 ? null : 0;
    return Math.round(((current - previous) / previous) * 100);
  };

  // Fill in the missing days so the chart has a continuous axis.
  const seriesMap = new Map(revenueSeries.map((row) => [row._id, row]));
  const series = [];
  for (let offset = 13; offset >= 0; offset -= 1) {
    const day = new Date(now.getTime() - offset * 24 * 60 * 60 * 1000);
    const key = day.toISOString().slice(0, 10);
    const row = seriesMap.get(key);
    series.push({ date: key, total: row ? Math.round(row.total * 100) / 100 : 0, orders: row ? row.orders : 0 });
  }

  const statusOrder = ['pending', 'confirmed', 'processing', 'shipped', 'delivered', 'cancelled'];
  const statusMap = new Map(statusBreakdown.map((row) => [row._id, row.count]));

  res.json({
    stats: {
      products: productCount,
      orders: orderCount,
      customers: customerCount,
      openOrders,
      revenue,
      averageOrderValue: paidOrders ? Math.round((revenue / paidOrders) * 100) / 100 : 0,
      revenueThisMonth,
      revenueChange: percentChange(revenueThisMonth, revenueLastMonth),
      ordersThisMonth: monthOrders,
      ordersChange: percentChange(monthOrders, lastMonthOrders),
      newCustomers: newCustomersThisMonth,
      customersChange: percentChange(newCustomersThisMonth, lastMonthCustomers),
    },
    revenueSeries: series,
    statusBreakdown: statusOrder.map((status) => ({ status, count: statusMap.get(status) ?? 0 })),
    topProducts,
    lowStock,
    recentOrders,
  });
});

// GET /api/admin/products
const listProducts = asyncHandler(async (req, res) => {
  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 10));
  const filter = {};

  if (req.query.q) {
    const term = arabicAwareRegex(req.query.q);
    if (term) filter.$or = [{ name: term }, { nameAr: term }, { sku: term }, { brand: term }];
  }
  if (req.query.category) filter.category = req.query.category;

  const [items, total] = await Promise.all([
    Product.find(filter)
      .populate('category', 'name nameAr slug')
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    Product.countDocuments(filter),
  ]);

  res.json({ items, pagination: { page, limit, total, totalPages: Math.ceil(total / limit) } });
});

// GET /api/admin/products/:id
const getProduct = asyncHandler(async (req, res) => {
  const product = await Product.findById(req.params.id).populate('category', 'name nameAr slug').lean();
  if (!product) throw ApiError.notFound('Product not found');
  res.json({ product });
});

// POST /api/admin/products
const createProduct = asyncHandler(async (req, res) => {
  const category = await Category.findById(req.body.category);
  if (!category) throw ApiError.badRequest('Choose a valid category');

  const product = await Product.create({
    name: req.body.name,
    nameAr: req.body.nameAr || '',
    description: req.body.description,
    descriptionAr: req.body.descriptionAr || '',
    brand: req.body.brand || '',
    category: category._id,
    price: req.body.price,
    compareAtPrice: req.body.compareAtPrice ?? null,
    images: req.body.images || [],
    stock: req.body.stock ?? 0,
    sku: req.body.sku || '',
    isActive: req.body.isActive ?? true,
  });

  res.status(201).json({ product });
});

// PATCH /api/admin/products/:id
const updateProduct = asyncHandler(async (req, res) => {
  const product = await Product.findById(req.params.id);
  if (!product) throw ApiError.notFound('Product not found');

  if (req.body.category) {
    const category = await Category.findById(req.body.category);
    if (!category) throw ApiError.badRequest('Choose a valid category');
  }

  const editable = [
    'name',
    'nameAr',
    'description',
    'descriptionAr',
    'brand',
    'category',
    'price',
    'compareAtPrice',
    'images',
    'stock',
    'sku',
    'isActive',
  ];
  editable.forEach((field) => {
    if (req.body[field] !== undefined) product[field] = req.body[field];
  });

  await product.save();
  res.json({ product });
});

// DELETE /api/admin/products/:id
const deleteProduct = asyncHandler(async (req, res) => {
  const product = await Product.findById(req.params.id);
  if (!product) throw ApiError.notFound('Product not found');

  await Promise.all([
    product.deleteOne(),
    Review.deleteMany({ product: product._id }),
    Cart.updateMany({}, { $pull: { items: { product: product._id } } }),
    User.updateMany({}, { $pull: { wishlist: product._id } }),
  ]);

  res.json({ message: 'Product deleted' });
});

// GET /api/admin/categories
const listCategories = asyncHandler(async (_req, res) => {
  const [categories, counts] = await Promise.all([
    Category.find().sort({ name: 1 }).lean(),
    Product.aggregate([{ $group: { _id: '$category', productCount: { $sum: 1 } } }]),
  ]);
  const countMap = new Map(counts.map((c) => [String(c._id), c.productCount]));
  res.json({
    items: categories.map((category) => ({
      ...category,
      productCount: countMap.get(String(category._id)) || 0,
    })),
  });
});

// POST /api/admin/categories
const createCategory = asyncHandler(async (req, res) => {
  const category = await Category.create({
    name: req.body.name,
    nameAr: req.body.nameAr || '',
    description: req.body.description || '',
    descriptionAr: req.body.descriptionAr || '',
    isActive: req.body.isActive ?? true,
  });
  res.status(201).json({ category });
});

// PATCH /api/admin/categories/:id
const updateCategory = asyncHandler(async (req, res) => {
  const category = await Category.findById(req.params.id);
  if (!category) throw ApiError.notFound('Category not found');

  if (req.body.name !== undefined) category.name = req.body.name;
  if (req.body.nameAr !== undefined) category.nameAr = req.body.nameAr;
  if (req.body.description !== undefined) category.description = req.body.description;
  if (req.body.descriptionAr !== undefined) category.descriptionAr = req.body.descriptionAr;
  if (req.body.isActive !== undefined) category.isActive = req.body.isActive;

  await category.save();
  res.json({ category });
});

// DELETE /api/admin/categories/:id
const deleteCategory = asyncHandler(async (req, res) => {
  const category = await Category.findById(req.params.id);
  if (!category) throw ApiError.notFound('Category not found');

  const productCount = await Product.countDocuments({ category: category._id });
  if (productCount > 0) {
    throw ApiError.conflict(
      `This category still has ${productCount} product(s). Move or delete them first.`
    );
  }

  await category.deleteOne();
  res.json({ message: 'Category deleted' });
});

// GET /api/admin/orders
const listOrders = asyncHandler(async (req, res) => {
  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 10));
  const filter = {};

  if (req.query.status && req.query.status !== 'all') filter.status = req.query.status;

  if (req.query.q) {
    const term = arabicAwareRegex(req.query.q);
    const matchingUsers = term
      ? await User.find({ $or: [{ name: term }, { nameAr: term }, { email: term }] })
      .select('_id')
      .lean()
      : [];
    if (term) {
      filter.$or = [{ orderNumber: term }, { 'shippingAddress.fullName': term }];
      if (matchingUsers.length) filter.$or.push({ user: { $in: matchingUsers.map((u) => u._id) } });
    }
  }

  const [items, total] = await Promise.all([
    Order.find(filter)
      .select(
        'orderNumber status paymentStatus paymentMethod total currency placedAt items user shippingAddress'
      )
      .populate('user', 'name nameAr email')
      .sort({ placedAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    Order.countDocuments(filter),
  ]);

  res.json({ items, pagination: { page, limit, total, totalPages: Math.ceil(total / limit) } });
});

// GET /api/admin/orders/:id
const getOrder = asyncHandler(async (req, res) => {
  const order = await Order.findById(req.params.id).populate('user', 'name nameAr email phone').lean();
  if (!order) throw ApiError.notFound('Order not found');
  res.json({ order });
});

// PATCH /api/admin/orders/:id/status
const updateOrderStatus = asyncHandler(async (req, res) => {
  const { status, note = '' } = req.body;
  const order = await Order.findById(req.params.id);
  if (!order) throw ApiError.notFound('Order not found');

  if (order.status === status) {
    return res.json({ order: order.toJSON() });
  }
  if (order.status === 'cancelled') {
    throw ApiError.badRequest('A cancelled order cannot be reopened');
  }
  if (order.status === 'delivered' && status !== 'cancelled') {
    throw ApiError.badRequest('A delivered order can only be marked as cancelled (refund)');
  }

  // A card order is only delivered once the money has actually arrived. Marking
  // it delivered while Stripe still shows the payment pending would record a
  // sale that was never collected, so the admin has to wait for the payment or
  // cancel the order instead.
  if (status === 'delivered' && order.paymentMethod === 'card' && order.paymentStatus !== 'paid') {
    throw ApiError.badRequest(
      'This card order has not been paid yet. Wait for the payment to clear, or cancel the order instead.',
      undefined,
      'ORDER_NOT_PAID'
    );
  }

  // Cancelling puts the reserved stock back on the shelf.
  if (status === 'cancelled') {
    // A paid card order is refunded through Stripe for real. If that fails the
    // cancellation is refused, because telling the buyer "refunded" when the
    // money never moved is worse than making the admin try again.
    if (order.paymentStatus === 'paid' && order.paymentMethod === 'card') {
      const refund = await payments.getProvider('card').refund(order);
      order.paymentStatus = 'refunded';
      order.statusHistory.push({
        status: 'cancelled',
        at: new Date(),
        note: `${note ? note + ' - ' : ''}Refunded through Stripe (${refund.refundId})`,
      });
    } else if (order.paymentStatus === 'paid') {
      order.paymentStatus = 'refunded';
    }

    await Promise.all(
      order.items.map((item) =>
        Product.updateOne({ _id: item.product }, { $inc: { stock: item.quantity } })
      )
    );
  }

  // Cash on delivery is collected on delivery, so that is when it counts as paid.
  if (status === 'delivered' && order.paymentMethod === 'cod' && order.paymentStatus === 'pending') {
    order.paymentStatus = 'paid';
  }

  order.status = status;
  const refundNote = order.statusHistory.some((entry) => entry.status === 'cancelled');
  if (!refundNote) order.statusHistory.push({ status, at: new Date(), note });
  await order.save();

  res.json({ order: order.toJSON() });
});

// GET /api/admin/customers
const listCustomers = asyncHandler(async (req, res) => {
  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 10));

  // Customers plus the store's own admin accounts: the owner shows up in the
  // list like anyone else, instead of vanishing from it.
  const match = { role: { $in: ['customer', 'admin'] } };
  if (req.query.q) {
    const term = arabicAwareRegex(req.query.q);
    if (term) match.$or = [{ name: term }, { nameAr: term }, { email: term }];
  }

  const items = await User.aggregate([
    { $match: match },
    { $sort: { createdAt: -1 } },
    { $skip: (page - 1) * limit },
    { $limit: limit },
    { $lookup: { from: 'orders', localField: '_id', foreignField: 'user', as: 'orders' } },
    { $lookup: { from: 'reviews', localField: '_id', foreignField: 'user', as: 'reviews' } },
    { $lookup: { from: 'carts', localField: '_id', foreignField: 'user', as: 'carts' } },
    {
      $project: {
        name: 1,
        nameAr: 1,
        email: 1,
        phone: 1,
        createdAt: 1,
        orderCount: { $size: '$orders' },
        reviewCount: { $size: '$reviews' },
        wishlistCount: { $size: { $ifNull: ['$wishlist', []] } },
        cartItems: {
          $sum: {
            $map: { input: '$carts', as: 'c', in: { $size: { $ifNull: ['$$c.items', []] } } },
          },
        },
        totalSpent: {
          $sum: {
            $map: {
              input: {
                $filter: {
                  input: '$orders',
                  as: 'o',
                  cond: { $ne: ['$$o.status', 'cancelled'] },
                },
              },
              as: 'o',
              in: '$$o.total',
            },
          },
        },
      },
    },
  ]);

  const total = await User.countDocuments(match);
  res.json({ items, pagination: { page, limit, total, totalPages: Math.ceil(total / limit) } });
});

// DELETE /api/admin/customers/:id
// Removes the account and everything that hangs off it, so the address can
// register again and nothing is left pointing at a user that no longer exists.
const deleteCustomer = asyncHandler(async (req, res) => {
  const user = await User.findById(req.params.id);
  if (!user) throw ApiError.notFound('Customer not found');

  if (String(user._id) === String(req.user.id)) {
    throw ApiError.badRequest(
      'You cannot delete your own account from here.',
      undefined,
      'CANNOT_DELETE_SELF'
    );
  }
  if (user.role === 'admin') {
    throw ApiError.badRequest(
      'An admin account cannot be deleted from the customer list.',
      undefined,
      'CANNOT_DELETE_ADMIN'
    );
  }

  const removed = await deleteAccount.countAndRemove(user);
  res.json({ message: 'Customer deleted', removed });
});

module.exports = {
  getStats,
  listProducts,
  getProduct,
  createProduct,
  updateProduct,
  deleteProduct,
  listCategories,
  createCategory,
  updateCategory,
  deleteCategory,
  listOrders,
  getOrder,
  updateOrderStatus,
  listCustomers,
  deleteCustomer,
};
