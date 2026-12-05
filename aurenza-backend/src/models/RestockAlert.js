const mongoose = require('mongoose');

const restockAlertSchema = new mongoose.Schema(
  {
    product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true, index: true },
    productName: { type: String, required: true, maxlength: 180, trim: true },
    variantSku: { type: String, maxlength: 80, trim: true },
    contact: { type: String, required: true, maxlength: 140, trim: true },
    channel: { type: String, enum: ['email', 'whatsapp'], default: 'email' },
    status: { type: String, enum: ['waiting', 'notified'], default: 'waiting' },
  },
  { timestamps: true }
);

restockAlertSchema.index({ product: 1, contact: 1, variantSku: 1 }, { unique: true });

module.exports = mongoose.model('RestockAlert', restockAlertSchema);
