const mongoose=require('mongoose');
const schema=new mongoose.Schema({key:{type:String,required:true,unique:true},value:mongoose.Schema.Types.Mixed,updatedBy:{type:mongoose.Schema.Types.ObjectId,ref:'User'}},{timestamps:true});
schema.statics.getHeroSettings = async function () {
  const doc = await this.findOne({ key: 'hero' }).lean();
  if (!doc) return { mode: 'products', autoplayMs: 5000, maxItems: 9 };
  const v = doc.value || {};
  return {
    mode: ['products', 'collections', 'combos'].includes(v.mode) ? v.mode : 'products',
    autoplayMs: Number.isFinite(Number(v.autoplayMs)) ? Math.min(15000, Math.max(3000, Number(v.autoplayMs))) : 5000,
    maxItems: Number.isFinite(Number(v.maxItems)) ? Math.min(9, Math.max(3, Number(v.maxItems))) : 9,
  };
};
schema.statics.setHeroSettings = async function (patch, updatedBy) {
  const current = await this.getHeroSettings();
  const next = { ...current, ...patch };
  if (['products', 'collections', 'combos'].indexOf(next.mode) === -1) next.mode = 'products';
  next.autoplayMs = Math.min(15000, Math.max(3000, Number(next.autoplayMs || 5000)));
  next.maxItems = Math.min(9, Math.max(3, Number(next.maxItems || 9)));
  const doc = await this.findOneAndUpdate(
    { key: 'hero' },
    { key: 'hero', value: next, updatedBy },
    { upsert: true, new: true, setDefaultsOnInsert: true },
  );
  return next;
};
module.exports=mongoose.model('StoreSettings',schema);