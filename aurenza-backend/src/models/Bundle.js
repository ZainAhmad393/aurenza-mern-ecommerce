const mongoose = require('mongoose');

// "Build Your Own Bundle" - customer picks N products for a discounted bundle price
const bundleSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    name: { type: String, default: 'My Custom Bundle' },
    items: [
      {
        product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
        quantity: { type: Number, default: 1 },
      },
    ],
    originalTotal: { type: Number, required: true },
    discountPercent: { type: Number, default: 10 },
    finalTotal: { type: Number, required: true },
    status: { type: String, enum: ['draft', 'ordered'], default: 'draft' },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Bundle', bundleSchema);
