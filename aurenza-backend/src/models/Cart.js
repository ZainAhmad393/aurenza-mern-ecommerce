const mongoose = require('mongoose');

const cartItemSchema = new mongoose.Schema({
  product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
  quantity: { type: Number, required: true, default: 1 },
  variantSku: { type: String, trim: true },
  price: { type: Number, required: true }, // snapshot price at time of adding
  bundle: { type: mongoose.Schema.Types.ObjectId, ref: 'Bundle' }, // if part of a custom bundle
  combo: { type: mongoose.Schema.Types.ObjectId, ref: 'Combo' }, // if part of a combo
});

const cartSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
    items: [cartItemSchema],
  },
  { timestamps: true }
);

module.exports = mongoose.model('Cart', cartSchema);
