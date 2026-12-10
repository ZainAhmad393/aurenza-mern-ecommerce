const mongoose = require('mongoose');

const orderItemSchema = new mongoose.Schema({
  product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
  name: String,
  image: String,
  quantity: { type: Number, required: true },
  variantSku: String,
  price: { type: Number, required: true },
});

const orderSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: false },
    guestInfo: { name: String, email: String, phone: String },
    isGuestOrder: { type: Boolean, default: false },
    orderNumber: { type: String, required: true, unique: true },
    idempotencyKey: { type: String, unique: true, sparse: true, maxlength: 120 },
    items: [orderItemSchema],
    shippingAddress: {
      fullName: String,
      phone: String,
      street: String,
      city: String,
      province: String,
      postalCode: String,
    },
    paymentMethod: {
      type: String,
      enum: ['easypaisa', 'jazzcash', 'bank_transfer', 'cod'],
      required: true,
    },
    paymentStatus: {
      type: String,
      enum: ['pending', 'paid', 'failed', 'refunded'],
      default: 'pending',
    },
    paymentReference: String, // transaction ID from gateway or bank slip ref
    couponCode: { type: String, uppercase: true, trim: true },
    discountAmount: { type: Number, default: 0, min: 0 },
    itemsPrice: { type: Number, required: true },
    shippingPrice: { type: Number, required: true, default: 0 },
    totalPrice: { type: Number, required: true },
    orderStatus: {
      type: String,
      enum: ['pending', 'confirmed', 'processing', 'shipped', 'delivered', 'cancelled', 'returned'],
      default: 'pending',
    },
    confirmationChannel: {
      type: String,
      enum: ['none', 'email_button', 'whatsapp', 'admin_manual', 'customer_account'],
      default: 'none',
    },
    confirmedAt: Date,
    giftPackaging: {
      type: String,
      enum: ['cotton_pouch', 'cedar_box'],
      default: 'cotton_pouch',
    },
    giftNote: { type: String, maxlength: 300, trim: true },
    hideGiftPrice: { type: Boolean, default: false },
    courier: { type: String, maxlength: 80, trim: true },
    trackingNumber: { type: String, maxlength: 100, trim: true },
    shippedAt: Date,
    deliveredAt: Date,
    returnRequested: { type: Boolean, default: false },
    returnReason: String,
    returnedAt: Date,
    refundedAt: Date,
    refundAmount: Number,
  },
  { timestamps: true }
);

module.exports = mongoose.model('Order', orderSchema);
