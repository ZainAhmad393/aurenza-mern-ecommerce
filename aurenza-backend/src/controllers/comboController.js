const asyncHandler = require('express-async-handler');
const Combo = require('../models/Combo');

const { isDbReady, COMBOS } = require('../utils/offlineCatalog');

const getCombos = asyncHandler(async (req, res) => {
  const { eventTag } = req.query;
  if (!isDbReady()) {
    const filtered = eventTag ? COMBOS.filter((c) => c.eventTag === eventTag) : COMBOS;
    return res.json(filtered);
  }
  const filter = { isActive: true };
  if (eventTag) filter.eventTag = eventTag;
  const combos = await Combo.find(filter)
    .populate({
      path: 'products',
      populate: { path: 'category' }
    })
    .populate({
      path: 'hotspots.product',
      populate: { path: 'category' }
    });
  res.json(combos);
});

const getComboBySlug = asyncHandler(async (req, res) => {
  if (!isDbReady()) {
    const combo = COMBOS.find((c) => c.slug === req.params.slug);
    if (!combo) {
      res.status(404);
      throw new Error('Combo not found');
    }
    return res.json(combo);
  }
  const combo = await Combo.findOne({ slug: req.params.slug })
    .populate({
      path: 'products',
      populate: { path: 'category' }
    })
    .populate({
      path: 'hotspots.product',
      populate: { path: 'category' }
    });
  if (!combo) {
    res.status(404);
    throw new Error('Combo not found');
  }
  res.json(combo);
});

// Admin CRUD
const createCombo = asyncHandler(async (req, res) => {
  const combo = await Combo.create(req.body);
  res.status(201).json(combo);
});

const updateCombo = asyncHandler(async (req, res) => {
  const combo = await Combo.findByIdAndUpdate(req.params.id, req.body, { new: true });
  res.json(combo);
});

const deleteCombo = asyncHandler(async (req, res) => {
  await Combo.findByIdAndDelete(req.params.id);
  res.json({ message: 'Combo deleted' });
});

module.exports = { getCombos, getComboBySlug, createCombo, updateCombo, deleteCombo };
