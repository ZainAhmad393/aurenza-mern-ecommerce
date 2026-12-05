const cloudinary = require('cloudinary').v2;
const mongoose = require('mongoose');

mongoose.set('bufferCommands', false);

const connectDB = async () => {
  const uri = process.env.MONGODB_URI;
  if (!uri) {
    console.warn('[MONGODB] MONGODB_URI not set — running with offline fallback.');
    return false;
  }
  try {
    const conn = await mongoose.connect(uri, {
      serverSelectionTimeoutMS: 3000,
    });
    console.log(`[MONGODB] Connected: ${conn.connection.host}`);

    // Sync Product model indexes to remove stale database indexes
    const Product = require('../models/Product');
    await Product.syncIndexes().catch((err) => {
      console.warn('[MONGODB] Product index sync warning:', err.message);
    });
    return true;
  } catch (error) {
    console.warn(`[MONGODB] Not connected (${error.message}) — some features may not work.`);
    return false;
  }
};

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
});

module.exports = { connectDB, cloudinary };