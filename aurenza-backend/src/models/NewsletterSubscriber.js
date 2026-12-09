const mongoose = require('mongoose');

const newsletterSubscriberSchema = new mongoose.Schema(
  {
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      maxlength: 160,
    },
    name: {
      type: String,
      trim: true,
      maxlength: 120,
      default: '',
    },
    source: {
      type: String,
      enum: ['footer', 'checkout', 'admin'],
      default: 'footer',
    },
    isSubscribed: {
      type: Boolean,
      default: true,
    },
  },
  { timestamps: true }
);

newsletterSubscriberSchema.index({ isSubscribed: 1, createdAt: -1 });

module.exports = mongoose.model('NewsletterSubscriber', newsletterSubscriberSchema);
