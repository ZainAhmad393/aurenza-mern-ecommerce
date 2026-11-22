/**
 * One-time fix for the products collection's indexes.
 *
 * Run once with:  node scripts/fixProductIndexes.js
 *
 * What it does:
 *  1. Drops the stale `productId_1` unique index (left over from an old schema).
 *  2. Drops the old non-sparse `sku_1` unique index.
 *  3. Clears out empty-string SKUs so they don't collide once sku_1 is sparse.
 *  4. Calls Product.syncIndexes() so the collection's indexes exactly match
 *     the current schema (sparse sku, text index, compound indexes, etc).
 */
require('dotenv').config();
const mongoose = require('mongoose');
const Product = require('../models/Product');

async function run() {
  await mongoose.connect(process.env.MONGO_URI);
  console.log('Connected to MongoDB');

  const existing = await Product.collection.indexes();
  console.log('Existing indexes:', existing.map((i) => i.name));

  for (const name of ['productId_1', 'sku_1']) {
    if (existing.some((i) => i.name === name)) {
      await Product.collection.dropIndex(name);
      console.log(`Dropped index: ${name}`);
    }
  }

  const { modifiedCount } = await Product.updateMany({ sku: '' }, { $unset: { sku: '' } });
  console.log(`Cleared empty-string sku on ${modifiedCount} product(s)`);

  const result = await Product.syncIndexes();
  console.log('Synced indexes to match schema:', result);

  await mongoose.disconnect();
  console.log('Done.');
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});