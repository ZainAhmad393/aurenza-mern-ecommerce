const asyncHandler = require('express-async-handler');
const Product = require('../models/Product');
const Category = require('../models/Category');
const AuditLog = require('../models/AuditLog');
const Order = require('../models/Order');
const cloudinary = require('../config/cloudinary');
const validateVariants = (variants) => { if (variants === undefined) return null; if (!Array.isArray(variants) || variants.length > 100) return 'Variants must be a list of at most 100 entries.'; const seen = new Set(); for (const v of variants) { if (!v || typeof v.sku !== 'string' || !v.sku.trim()) return 'Each variant requires a SKU.'; const sku=v.sku.trim().toLowerCase(); if(seen.has(sku)) return 'Variant SKUs must be unique within a product.'; seen.add(sku); if(v.price!==undefined && v.price!==null && v.price!=='' && (!Number.isFinite(Number(v.price))||Number(v.price)<0)) return 'Variant price must be a non-negative number.'; if(!Number.isInteger(Number(v.stock))||Number(v.stock)<0) return 'Variant stock must be a non-negative integer.'; } return null; };
const getPublicIdFromUrl = (url) => {
  if (!url || typeof url !== 'string' || !url.includes('cloudinary.com')) return null;
  const parts = url.split('/upload/'); if (parts.length < 2) return null;
  let path = parts[1].replace(/^v\d+\//, ''); const dot = path.lastIndexOf('.'); if (dot !== -1) path = path.substring(0, dot); return path;
};
const { isDbReady, queryOfflineProducts, prodBySlug, prodById, offlineRestockAlerts } = require('../utils/offlineCatalog');
const RestockAlert = require('../models/RestockAlert');
const Notification = require('../models/Notification');

const getProducts = asyncHandler(async (req, res) => {
  const { category, minPrice, maxPrice, search, eventTag, sort, featured, page = '1', limit = '24', inStock } = req.query;
  const min = minPrice === undefined ? undefined : Number(minPrice); const max = maxPrice === undefined ? undefined : Number(maxPrice);
  if ((min !== undefined && (!Number.isFinite(min) || min < 0)) || (max !== undefined && (!Number.isFinite(max) || max < 0)) || (min !== undefined && max !== undefined && min > max)) return res.status(400).json({ success: false, message: 'Invalid price filter.' });
  if (!isDbReady()) {
    return res.json(queryOfflineProducts(req.query));
  }
  const pageNum = Math.max(1, Math.min(100000, parseInt(page, 10) || 1));
  const pageSize = Math.max(1, Math.min(100, parseInt(limit, 10) || 24));
  const filter = { isActive: true };
  if (category) filter.category = category;
  if (eventTag) filter.eventTags = String(eventTag).slice(0, 80);
  if (featured === 'true') filter.isFeatured = true;
  if (inStock === 'true') filter.stock = { $gt: 0 };
  if (min !== undefined || max !== undefined) { filter.price = {}; if (min !== undefined) filter.price.$gte = min; if (max !== undefined) filter.price.$lte = max; }
  if (search && String(search).trim()) filter.$text = { $search: String(search).trim().slice(0, 100) };
  const sortBy = sort === 'price_asc' ? { price: 1 } : sort === 'price_desc' ? { price: -1 } : sort === 'popular' ? { numReviews: -1, rating: -1 } : { createdAt: -1 };
  const [products, total] = await Promise.all([Product.find(filter).populate('category', 'name slug').sort(sortBy).skip((pageNum - 1) * pageSize).limit(pageSize), Product.countDocuments(filter)]);
  res.json({ items: products, total, page: pageNum, limit: pageSize, pages: Math.ceil(total / pageSize) });
});
const getProductBySlug = asyncHandler(async (req, res) => {
  if (!isDbReady()) {
    const offline = prodBySlug.get(req.params.slug);
    if (!offline) return res.status(404).json({ success: false, message: 'Product not found.' });
    return res.json(offline);
  }
  const product = await Product.findOne({ slug: req.params.slug, isActive: true }).populate('category', 'name slug tryOnType');
  if (!product) return res.status(404).json({ success: false, message: 'Product not found.' });
  res.json(product);
});
const getProductById = asyncHandler(async (req, res) => {
  if (!isDbReady()) {
    const offline = prodById.get(req.params.id);
    if (!offline) return res.status(404).json({ success: false, message: 'Product not found.' });
    return res.json(offline);
  }
  const product = await Product.findOne({ _id: req.params.id, isActive: true }).populate('category', 'name slug tryOnType');
  if (!product) return res.status(404).json({ success: false, message: 'Product not found.' });
  res.json(product);
});
const createProduct = asyncHandler(async (req, res) => {
  const payload = { ...req.body };
  const variantError=validateVariants(payload.variants); if(variantError)return res.status(400).json({success:false,message:variantError}); if(Array.isArray(payload.variants)&&payload.variants.length){const duplicate=await Product.exists({'variants.sku':{$in:payload.variants.map(v=>String(v.sku).trim())}});if(duplicate)return res.status(409).json({success:false,message:'A variant SKU is already used by another product.'});payload.stock=payload.variants.filter(v=>v.isActive!==false).reduce((sum,v)=>sum+Number(v.stock||0),0);}
  if(payload.category && !(await Category.exists({_id:payload.category,isActive:true})))return res.status(400).json({success:false,message:'Choose a valid active category.'});
  if (payload.sku !== undefined && !String(payload.sku).trim()) delete payload.sku;
  if (payload.tryOnImage !== undefined && !String(payload.tryOnImage).trim()) delete payload.tryOnImage;
  if (payload.price !== undefined && (!Number.isFinite(Number(payload.price)) || Number(payload.price) < 0)) return res.status(400).json({ success: false, message: 'Price must be a non-negative number.' });
  if (payload.stock !== undefined && (!Number.isInteger(Number(payload.stock)) || Number(payload.stock) < 0)) return res.status(400).json({ success: false, message: 'Stock must be a non-negative integer.' });
  const product = await Product.create(payload); await AuditLog.create({actor:req.user._id,actorRole:req.user.role,action:'product.create',resourceType:'Product',resourceId:String(product._id),summary:`Created product ${product.name}`,ip:req.ip}).catch(()=>{}); res.status(201).json(product);
});
const updateProduct = asyncHandler(async (req, res) => {
  const payload = { ...req.body }; const variantError=validateVariants(payload.variants); if(variantError)return res.status(400).json({success:false,message:variantError}); if(Array.isArray(payload.variants)&&payload.variants.length){const duplicate=await Product.exists({_id:{$ne:req.params.id},'variants.sku':{$in:payload.variants.map(v=>String(v.sku).trim())}});if(duplicate)return res.status(409).json({success:false,message:'A variant SKU is already used by another product.'});payload.stock=payload.variants.filter(v=>v.isActive!==false).reduce((sum,v)=>sum+Number(v.stock||0),0);} if(payload.category && !(await Category.exists({_id:payload.category,isActive:true})))return res.status(400).json({success:false,message:'Choose a valid active category.'}); delete payload._id; delete payload.createdAt; delete payload.updatedAt;
  if ('role' in payload) delete payload.role;
  if ('price' in payload && (!Number.isFinite(Number(payload.price)) || Number(payload.price) < 0)) return res.status(400).json({ success: false, message: 'Price must be a non-negative number.' });
  if ('stock' in payload && (!Number.isInteger(Number(payload.stock)) || Number(payload.stock) < 0)) return res.status(400).json({ success: false, message: 'Stock must be a non-negative integer.' });
  if ('sku' in payload && !String(payload.sku || '').trim()) payload.sku = undefined;
  if ('tryOnImage' in payload && !String(payload.tryOnImage || '').trim()) payload.tryOnImage = undefined;
  const product = await Product.findByIdAndUpdate(req.params.id, payload, { new: true, runValidators: true });
  if (!product) return res.status(404).json({ success: false, message: 'Product not found.' }); await AuditLog.create({actor:req.user._id,actorRole:req.user.role,action:'product.update',resourceType:'Product',resourceId:String(product._id),summary:`Updated product ${product.name}`,ip:req.ip}).catch(()=>{}); res.json(product);
});
const bulkUpdateProducts = asyncHandler(async (req, res) => {
  const { ids, update } = req.body;

  if (!Array.isArray(ids) || ids.length === 0 || ids.length > 200) {
    return res.status(400).json({ success: false, message: 'Provide between 1 and 200 product ids.' });
  }
  if (!update || typeof update !== 'object' || Array.isArray(update)) {
    return res.status(400).json({ success: false, message: 'update object is required.' });
  }

  // Only allow these fields to be changed in bulk
  const allowed = ['isActive', 'isFeatured', 'category', 'eventTags'];
  const changes = {};
  for (const key of allowed) {
    if (key in update) changes[key] = update[key];
  }
  if (Object.keys(changes).length === 0) {
    return res.status(400).json({ success: false, message: 'No valid fields to update.' });
  }

  if (changes.category && !(await Category.exists({ _id: changes.category, isActive: true }))) {
    return res.status(400).json({ success: false, message: 'Choose a valid active category.' });
  }

  const result = await Product.updateMany(
    { _id: { $in: ids } },
    { $set: changes },
    { runValidators: true }
  );

  await AuditLog.create({
    actor: req.user._id,
    actorRole: req.user.role,
    action: 'product.bulkUpdate',
    resourceType: 'Product',
    resourceId: ids.join(',').slice(0, 200),
    summary: `Bulk updated ${result.modifiedCount} product(s): ${Object.keys(changes).join(', ')}`,
    ip: req.ip,
  }).catch(() => {});

  res.json({ matched: result.matchedCount, modified: result.modifiedCount });
});
const deleteProduct = asyncHandler(async (req, res) => {
  const product = await Product.findById(req.params.id); if (!product) return res.status(404).json({ success: false, message: 'Product not found.' });
  const hasOrders = await Order.exists({ 'items.product': product._id });
  if (hasOrders) { product.isActive = false; await product.save(); await AuditLog.create({actor:req.user._id,actorRole:req.user.role,action:'product.archive',resourceType:'Product',resourceId:String(product._id),summary:`Archived product ${product.name}`,ip:req.ip}).catch(()=>{}); return res.json({ message: 'Product archived because it appears in order history.', archived: true }); }
  for (const url of [...(product.images || []), ...(product.tryOnImage ? [product.tryOnImage] : [])]) { const id = getPublicIdFromUrl(url); if (id) { try { await cloudinary.uploader.destroy(id); } catch (err) { console.warn('[Cloudinary] Image cleanup failed:', err.message); } } }
  await product.deleteOne(); await AuditLog.create({actor:req.user._id,actorRole:req.user.role,action:'product.delete',resourceType:'Product',resourceId:String(product._id),summary:`Deleted product ${product.name}`,ip:req.ip}).catch(()=>{}); res.json({ message: 'Product deleted.' });
});

const { createNotificationSafe } = require('../utils/offlineOpsStore');

const requestRestockAlert = asyncHandler(async (req, res) => {
  const rawContact = String(req.body?.contact || '').trim();
  const channel = req.body?.channel === 'whatsapp' ? 'whatsapp' : 'email';
  const variantSku = typeof req.body?.variantSku === 'string' ? req.body.variantSku.trim().slice(0, 80) : '';

  if (channel === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(rawContact)) {
    return res.status(400).json({ success: false, message: 'Enter a valid email address for restock updates.' });
  }
  if (channel === 'whatsapp' && rawContact.replace(/\D/g, '').length < 7) {
    return res.status(400).json({ success: false, message: 'Enter a valid WhatsApp number for restock updates.' });
  }

  const contact = channel === 'email' ? rawContact.toLowerCase().slice(0, 140) : rawContact.slice(0, 40);

  if (!isDbReady()) {
    const product = prodById.get(String(req.params.id)) || prodBySlug.get(String(req.params.id));
    if (!product) return res.status(404).json({ success: false, message: 'Plate not found.' });
    const exists = offlineRestockAlerts.find(
      (a) => String(a.product) === String(product._id) && a.contact === contact && (a.variantSku || '') === variantSku
    );
    if (!exists) {
      offlineRestockAlerts.unshift({
        _id: `alert-${Date.now()}`,
        product: product._id,
        productName: product.name,
        variantSku,
        contact,
        channel,
        status: 'waiting',
        createdAt: new Date().toISOString(),
      });
      await createNotificationSafe({
        audience: 'admin',
        title: 'Restock waitlist request',
        message: `${contact} requested ${product.name}${variantSku ? ` (${variantSku})` : ''} restock alert.`,
        type: 'system',
        link: '/admin/operations?tab=restock-alerts',
      });
    }
    return res.status(201).json({ success: true, message: 'Restock alert saved for the next kiln batch.' });
  }

  const product = await Product.findById(req.params.id).select('name');
  if (!product) return res.status(404).json({ success: false, message: 'Plate not found.' });

  await RestockAlert.findOneAndUpdate(
    { product: product._id, contact, variantSku },
    { $setOnInsert: { product: product._id, productName: product.name, variantSku, contact, channel, status: 'waiting' } },
    { upsert: true, new: true }
  );

  await createNotificationSafe({
    audience: 'admin',
    title: 'Restock waitlist request',
    message: `${contact} requested ${product.name}${variantSku ? ` (${variantSku})` : ''} restock alert.`,
    type: 'system',
    link: '/admin/operations?tab=restock-alerts',
  });

  res.status(201).json({ success: true, message: 'Restock alert saved for the next kiln batch.' });
});

module.exports = { getProducts, getProductBySlug, getProductById, createProduct, updateProduct, deleteProduct, bulkUpdateProducts, requestRestockAlert };