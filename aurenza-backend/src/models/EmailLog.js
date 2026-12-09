const mongoose = require('mongoose');

const emailLogSchema = new mongoose.Schema(
  {
    to: {
      type: String,
      required: true,
      maxlength: 320,
    },
    recipientCount: {
      type: Number,
      default: 1,
    },
    subject: {
      type: String,
      required: true,
      maxlength: 240,
    },
    type: {
      type: String,
      enum: [
        'order_confirmation',
        'order_status',
        'payment_verified',
        'refund',
        'offer_broadcast',
        'newsletter_welcome',
        'restock_alert',
        'admin_alert',
        'auth',
        'test',
        'other',
      ],
      default: 'other',
    },
    status: {
      type: String,
      enum: ['sent', 'logged_no_smtp', 'failed'],
      default: 'sent',
    },
    preview: {
      type: String,
      maxlength: 400,
      default: '',
    },
    errorMessage: {
      type: String,
      maxlength: 400,
      default: '',
    },
  },
  { timestamps: true }
);

emailLogSchema.index({ createdAt: -1 });

module.exports = mongoose.model('EmailLog', emailLogSchema);
