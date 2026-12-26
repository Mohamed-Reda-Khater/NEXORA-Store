'use strict';

const mongoose = require('mongoose');

/**
 * A customer asking to send something back. One row per request; the admin
 * moves it through requested → approved → received → refunded (or rejected).
 */
const returnItemSchema = new mongoose.Schema(
  {
    product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
    name: { type: String, required: true },
    quantity: { type: Number, required: true, min: 1 },
    lineTotal: { type: Number, required: true, min: 0 },
  },
  { _id: false }
);

const returnRequestSchema = new mongoose.Schema(
  {
    order: { type: mongoose.Schema.Types.ObjectId, ref: 'Order', required: true, index: true },
    orderNumber: { type: String, required: true, trim: true },
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    items: { type: [returnItemSchema], default: [] },
    reason: { type: String, required: true, trim: true },
    note: { type: String, trim: true, default: '' },
    status: {
      type: String,
      enum: ['requested', 'approved', 'rejected', 'received', 'refunded'],
      default: 'requested',
    },
    adminNote: { type: String, trim: true, default: '' },
    history: {
      type: [{ status: String, at: Date, note: String }],
      default: [],
    },
  },
  { timestamps: true }
);

returnRequestSchema.set('toJSON', {
  virtuals: true,
  versionKey: false,
  transform: (_doc, ret) => {
    ret.id = ret._id;
    return ret;
  },
});

module.exports = mongoose.model('ReturnRequest', returnRequestSchema);
