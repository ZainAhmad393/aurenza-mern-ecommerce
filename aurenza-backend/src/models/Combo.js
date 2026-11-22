const mongoose = require('mongoose');

const hotspotSchema = new mongoose.Schema(
  {
    product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product' },
    x: { type: Number },
    y: { type: Number },
  },
  { _id: false }
);

// Pre-built curated combos e.g. "Eid Combo A", "Combo B", "Nikkah Set"
const comboSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    slug: { type: String, required: true, unique: true },
    description: String,
    image: String,
    cutoutImage: String, // transparent PNG of a model wearing the set
    foot: { type: Number, default: 0.05 }, // fraction of figure height shifted down
    hotspots: [hotspotSchema], // shop-dot positions as % of the figure
    eventTag: { type: String }, // eid, mehndi, nikkah, wedding, general
    products: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true }],
    comboPrice: { type: Number, required: true },
    originalPrice: { type: Number, required: true },
    showInHero: { type: Boolean, default: false, index: true },
    heroOrder: { type: Number, default: 0 },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

comboSchema.index({ showInHero: 1, heroOrder: 1, updatedAt: -1 });

module.exports = mongoose.model('Combo', comboSchema);
