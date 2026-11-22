const asyncHandler = require('express-async-handler');
const bcrypt = require('bcryptjs');
const mongoose = require('mongoose');
const User = require('../models/User');
const Product = require('../models/Product');
const Wishlist = require('../models/Wishlist');
const Order = require('../models/Order');
const Review = require('../models/Review');
const SupportTicket = require('../models/SupportTicket');
const Notification = require('../models/Notification');
const CustomizationRequest = require('../models/CustomizationRequest');
const AuditLog = require('../models/AuditLog');
const { sendEmail } = require('../utils/sendEmail');
const pageArgs = (q) => ({ page: Math.max(1, Number.parseInt(q.page,10)||1), limit: Math.min(50,Math.max(1,Number.parseInt(q.limit,10)||10)) });
const createNotification = (user,title,message,type='system',link) => Notification.create({user,title,message,type,link});

exports.changePassword = asyncHandler(async(req,res)=>{
 const {currentPassword,newPassword}=req.body||{};
 if(typeof currentPassword!=='string'||typeof newPassword!=='string'||newPassword.length<8) return res.status(400).json({message:'Current password and a new password of at least 8 characters are required.'});
 const user=await User.findById(req.user._id); if(!user||!(await user.matchPassword(currentPassword))) return res.status(400).json({message:'Current password is incorrect.'});
 user.password=newPassword; user.tokenVersion=(user.tokenVersion||0)+1; await user.save(); await AuditLog.create({actor:user._id,actorRole:user.role,action:'password.change',resourceType:'User',resourceId:String(user._id),ip:req.ip}); res.json({message:'Password changed successfully. Please sign in again on other devices.'});
});
exports.listOrders = asyncHandler(async(req,res)=>{const {page,limit}=pageArgs(req.query); const filter={user:req.user._id}; if(req.query.status)filter.orderStatus=String(req.query.status); const [items,total]=await Promise.all([Order.find(filter).sort({createdAt:-1}).skip((page-1)*limit).limit(limit).select('-paymentReference'),Order.countDocuments(filter)]);res.json({items,total,page,limit,pages:Math.ceil(total/limit)});});
exports.orderDetail = asyncHandler(async(req,res)=>{if(!mongoose.isValidObjectId(req.params.id))return res.status(404).json({message:'Order not found.'}); const order=await Order.findOne({_id:req.params.id,user:req.user._id}).select('-paymentReference'); if(!order)return res.status(404).json({message:'Order not found.'});res.json(order);});
exports.requestCancellation = asyncHandler(async(req,res)=>{
  if(!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({message:'Order not found.'});
  const order = await Order.findOneAndUpdate(
    { _id: req.params.id, user: req.user._id, orderStatus: { $in: ['pending', 'confirmed'] } },
    { $set: { orderStatus: 'cancelled' } },
    { new: true }
  );
  if(!order){
    const existing = await Order.findOne({_id:req.params.id,user:req.user._id});
    if(!existing) return res.status(404).json({message:'Order not found.'});
    return res.status(400).json({message:'This order can no longer be cancelled online. Please contact support.'});
  }
  const InventoryMovement = require('../models/InventoryMovement');
  for(const item of order.items){
    const p = await Product.findById(item.product);
    if(p){
      if(item.variantSku){
        const v = p.variants.find(x=>x.sku===item.variantSku);
        if(v){
          const before = v.stock;
          v.stock += item.quantity;
          p.stock += item.quantity;
          await p.save();
          await InventoryMovement.create({product:p._id,variantSku:item.variantSku,change:item.quantity,before,after:v.stock,reason:'Customer order cancellation',order:order._id,actor:req.user._id,kind:'cancellation'}).catch(()=>{});
        }
      } else {
        const before = p.stock;
        p.stock += item.quantity;
        await p.save();
        await InventoryMovement.create({product:p._id,change:item.quantity,before,after:p.stock,reason:'Customer order cancellation',order:order._id,actor:req.user._id,kind:'cancellation'}).catch(()=>{});
      }
    }
  }
  await createNotification(req.user._id,'Order cancelled',`Order ${order.orderNumber} has been cancelled.`,'order',`/orders/${order._id}`).catch(()=>{});
  res.json({message:'Order cancelled.',order});
});
exports.getWishlist = asyncHandler(async(req,res)=>{
  let wishlist=await Wishlist.findOne({user:req.user._id}).populate({path:'products',match:{isActive:true},populate:{path:'category',select:'name slug'}});
  const products = wishlist?.products || [];
  res.json({ products, productIds: products.map(p => String(p._id)) });
});
exports.updateWishlist = asyncHandler(async(req,res)=>{const {productId}=req.body||{};if(!mongoose.isValidObjectId(productId))return res.status(400).json({message:'A valid productId is required.'});const product=await Product.findOne({_id:productId,isActive:true});if(!product)return res.status(404).json({message:'Product not found.'});let wishlist=await Wishlist.findOne({user:req.user._id});if(!wishlist)wishlist=await Wishlist.create({user:req.user._id,products:[]});const exists=wishlist.products.some(id=>String(id)===String(productId));if(req.method==='DELETE'||req.body.action==='remove')wishlist.products=wishlist.products.filter(id=>String(id)!==String(productId));else if(exists)wishlist.products=wishlist.products.filter(id=>String(id)!==String(productId));else wishlist.products.push(product._id);await wishlist.save();res.json({products:wishlist.products,added:!exists&&req.method!=='DELETE'&&req.body.action!=='remove'});});
exports.createReview = asyncHandler(async(req,res)=>{const {productId,rating,title,body,orderId}=req.body||{};if(!mongoose.isValidObjectId(productId)||!Number.isInteger(Number(rating))||Number(rating)<1||Number(rating)>5||typeof body!=='string'||!body.trim())return res.status(400).json({message:'Product, rating from 1–5, and review text are required.'});const product=await Product.findOne({_id:productId,isActive:true});if(!product)return res.status(404).json({message:'Product not found.'});const purchased=await Order.exists({user:req.user._id,'items.product':product._id,orderStatus:'delivered'});if(!purchased)return res.status(403).json({message:'Reviews are available after a delivered purchase.'});try{const review=await Review.create({user:req.user._id,product:product._id,order:orderId,rating:Number(rating),title:String(title||'').slice(0,120),body:body.trim().slice(0,3000)});res.status(201).json(review);}catch(e){if(e.code===11000)return res.status(409).json({message:'You have already reviewed this product.'});throw e;}});
exports.myReviews = asyncHandler(async(req,res)=>res.json(await Review.find({user:req.user._id}).populate('product','name slug images').sort({createdAt:-1})));
exports.createCustomization = asyncHandler(async(req,res)=>{const {kind,description,budget,neededBy,referenceImages}=req.body||{};if(typeof description!=='string'||description.trim().length<10)return res.status(400).json({message:'Please describe your request in at least 10 characters.'});const images=Array.isArray(referenceImages)?referenceImages.filter(x=>typeof x==='string'&&/^https:\/\//i.test(x)).slice(0,5):[];const item=await CustomizationRequest.create({user:req.user._id,kind,description:description.trim().slice(0,5000),budget:budget===undefined?undefined:Number(budget),neededBy:neededBy||undefined,referenceImages:images});await createNotification(req.user._id,'Custom request received','Our team will review your personalized jewelry or gift request.','support');res.status(201).json(item);});
exports.listCustomizations = asyncHandler(async(req,res)=>res.json(await CustomizationRequest.find({user:req.user._id}).sort({createdAt:-1})));
exports.createTicket = asyncHandler(async(req,res)=>{const {subject,category,message}=req.body||{};if(typeof subject!=='string'||!subject.trim()||typeof message!=='string'||message.trim().length<3)return res.status(400).json({message:'Subject and message are required.'});const ticket=await SupportTicket.create({user:req.user._id,subject:subject.trim().slice(0,160),category,messages:[{author:req.user._id,authorRole:'customer',body:message.trim().slice(0,5000)}]});res.status(201).json(ticket);});
exports.listTickets = asyncHandler(async(req,res)=>res.json(await SupportTicket.find({user:req.user._id}).sort({updatedAt:-1})));
exports.getTicket = asyncHandler(async(req,res)=>{const t=await SupportTicket.findOne({_id:req.params.id,user:req.user._id}).populate('messages.author','name role');if(!t)return res.status(404).json({message:'Support ticket not found.'});res.json(t);});
exports.replyTicket = asyncHandler(async(req,res)=>{const {message}=req.body||{};if(typeof message!=='string'||message.trim().length<2)return res.status(400).json({message:'Reply cannot be empty.'});const t=await SupportTicket.findOne({_id:req.params.id,user:req.user._id});if(!t)return res.status(404).json({message:'Support ticket not found.'});if(['resolved','closed'].includes(t.status))return res.status(400).json({message:'This ticket is closed. Create a new ticket if you need more help.'});t.messages.push({author:req.user._id,authorRole:'customer',body:message.trim().slice(0,5000)});t.status='open';await t.save();res.json(t);});
exports.listNotifications = asyncHandler(async(req,res)=>{const {page,limit}=pageArgs(req.query);const filter={user:req.user._id};const [items,total,unread]=await Promise.all([Notification.find(filter).sort({createdAt:-1}).skip((page-1)*limit).limit(limit),Notification.countDocuments(filter),Notification.countDocuments({...filter,readAt:null})]);res.json({items,total,unread,page,limit,pages:Math.ceil(total/limit)});});
exports.readNotification = asyncHandler(async(req,res)=>{const n=await Notification.findOneAndUpdate({_id:req.params.id,user:req.user._id,readAt:null},{$set:{readAt:new Date()}},{new:true});if(!n)return res.status(404).json({message:'Notification not found or already read.'});res.json(n);});
