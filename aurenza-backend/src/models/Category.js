const mongoose = require('mongoose');

const categorySchema = new mongoose.Schema(
  {
    name: { type: String, required: true, unique: true },
    slug: { type: String, required: true, unique: true },
    description: String,
    image: String,
    tryOnType: {
      type: String,
      enum: ['earrings', 'necklace', 'ring', 'bracelet', 'none'],
      default: 'none',
    },
    heroImage: String, // cover for the ring card; falls back to the category image
    showInHero: { type: Boolean, default: false, index: true },
    heroOrder: { type: Number, default: 0 },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

categorySchema.index({ showInHero: 1, heroOrder: 1, updatedAt: -1 });

module.exports = mongoose.model('Category', categorySchema);
