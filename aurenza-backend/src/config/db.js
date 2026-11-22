const cloudinary = require('cloudinary').v2;
const mongoose = require('mongoose');

const connectDB = async () => {
  try {
    const conn = await mongoose.connect(process.env.MONGODB_URI);
    console.log(`[MONGODB] Connected: ${conn.connection.host}`);
    
    // Sync Product model indexes to remove stale database indexes
    const Product = require('../models/Product');
    await Product.syncIndexes().catch((err) => {
      console.warn('[MONGODB] Product index sync warning:', err.message);
    });
  } catch (error) {
    console.error(`[MONGODB] Connection Error: ${error.message}`);
    process.exit(1);
  }
};

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
});

module.exports = { connectDB, cloudinary };