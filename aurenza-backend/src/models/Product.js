const mongoose = require('mongoose');

const variantSchema = new mongoose.Schema(
  {
    sku: { type: String, required: true, trim: true },
    name: { type: String, trim: true },
    price: { type: Number, min: 0 },
    stock: { type: Number, required: true, min: 0, default: 0 },
    attributes: { type: Map, of: String, default: {} },
    isActive: { type: Boolean, default: true },
  },
  { _id: true }
);

const productSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    slug: { type: String, required: true, unique: true },
    description: { type: String, required: true },
    category: { type: mongoose.Schema.Types.ObjectId, ref: 'Category', required: true },
    material: { type: String, default: 'Gold Plated Alloy' },
    price: { type: Number, required: true },
    compareAtPrice: { type: Number },
    stock: { type: Number, required: true, default: 0 },
    variants: { type: [variantSchema], default: [] },
    sku: { type: String, unique: true, sparse: true },
    images: [{ type: String, required: true }],
    // Optional cutout image (transparent PNG of product)
    cutoutImage: { type: String },
    // Transparent PNG used for virtual try-on overlay (ears/neck/finger/wrist)
    tryOnImage: { type: String },
    tryOnType: {
      type: String,
      enum: ['earrings', 'necklace', 'ring', 'bracelet', 'none'],
      default: 'none',
    },
    tags: [String],
    isFeatured: { type: Boolean, default: false },
    isActive: { type: Boolean, default: true },
    showInHero: { type: Boolean, default: false, index: true },
    heroOrder: { type: Number, default: 0 },
    rating: { type: Number, default: 0 },
    numReviews: { type: Number, default: 0 },
    eventTags: [String], // e.g. ["eid", "mehndi", "nikkah", "wedding"]
  },
  { timestamps: true }
);

productSchema.index({ name: 'text', description: 'text', tags: 'text' });
productSchema.index({ showInHero: 1, heroOrder: 1, updatedAt: -1 });

module.exports = mongoose.model('Product', productSchema);
