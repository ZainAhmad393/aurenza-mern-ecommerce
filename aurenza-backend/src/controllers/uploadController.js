const asyncHandler = require('express-async-handler');
const cloudinary = require('../config/cloudinary');

// Helper to generate a transparent cutout PNG URL using Cloudinary e_background_removal
const generateCutoutUrl = (imageUrl) => {
  if (!imageUrl || typeof imageUrl !== 'string') return null;
  if (!imageUrl.includes('cloudinary.com')) return imageUrl;
  // If already contains transformation
  if (imageUrl.includes('e_background_removal')) return imageUrl;
  // Insert e_background_removal into the upload transformation path
  return imageUrl.replace('/upload/', '/upload/e_background_removal,f_png/');
};

const CLOUDINARY_UPLOAD_OPTIONS = {
  folder: 'aurenza/products',
  allowed_formats: ['jpg', 'jpeg', 'png', 'webp'],
  transformation: [{ width: 1600, height: 1600, crop: 'limit', quality: 'auto' }],
};

const uploadBufferToCloudinary = (buffer) =>
  new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(CLOUDINARY_UPLOAD_OPTIONS, (err, result) => {
      if (err) return reject(err);
      return resolve(result);
    });
    stream.end(buffer);
  });

// @desc Upload one or more images to Cloudinary (used by Admin Products form)
const uploadImages = asyncHandler(async (req, res) => {
  if (!req.files || req.files.length === 0) {
    res.status(400);
    throw new Error('No files uploaded');
  }

  const results = await Promise.all(
    req.files.map((file) => {
      if (!file?.buffer) {
        throw new Error('Invalid uploaded file payload.');
      }
      return uploadBufferToCloudinary(file.buffer);
    })
  );

  const urls = results.map((result) => result.secure_url);
  res.status(201).json({ urls });
});

// @desc Generate a background-removed cutout URL using Cloudinary
const createCutout = asyncHandler(async (req, res) => {
  const { imageUrl } = req.body;
  if (!imageUrl) {
    return res.status(400).json({ success: false, message: 'Image URL is required' });
  }

  // Cloudinary background removal transformation
  const cutoutUrl = generateCutoutUrl(imageUrl);
  res.json({
    success: true,
    cutoutUrl,
    note: 'Cloudinary background removal transform generated. Ensure the Background Removal add-on is active in your Cloudinary account.',
  });
});

const getPublicIdFromUrl = (url) => {
  if (!url || typeof url !== 'string' || !url.includes('cloudinary.com')) return null;
  const parts = url.split('/upload/');
  if (parts.length < 2) return null;
  let path = parts[1];
  path = path.replace(/^v\d+\//, '');
  const lastDotIndex = path.lastIndexOf('.');
  if (lastDotIndex !== -1) {
    path = path.substring(0, lastDotIndex);
  }
  return path;
};

// @desc Delete an image from Cloudinary
const deleteImage = asyncHandler(async (req, res) => {
  const { publicId, url } = req.body;
  const targetPublicId = publicId || getPublicIdFromUrl(url);

  if (!targetPublicId) {
    res.status(400);
    throw new Error('Valid publicId or Cloudinary image url is required');
  }
  await cloudinary.uploader.destroy(targetPublicId);
  res.json({ message: 'Image deleted from Cloudinary' });
});

module.exports = { uploadImages, createCutout, generateCutoutUrl, deleteImage };
