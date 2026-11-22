import { useState, useEffect } from 'react';
import ProductImageUploader from './ProductImageUploader';
import { slugPreview } from '../../../utils/format';

export const emptyForm = {
  name: '',
  slug: '',
  description: '',
  category: '',
  material: 'Gold Plated Alloy',
  price: '',
  compareAtPrice: '',
  stock: 0,
  variants: [],
  sku: '',
  images: [],
  tryOnImage: '',
  tryOnType: 'none',
  tags: '',
  eventTags: '',
  isFeatured: false,
  isActive: true,
  showInHero: false,
  heroOrder: 0,
  cutoutImage: '',
};

export default function ProductForm({
  initialValue = emptyForm,
  categories = [],
  onSubmit,
  onCancel,
  submitting = false,
}) {
  const [formData, setFormData] = useState(emptyForm);
  const [autoSlug, setAutoSlug] = useState(true);

  useEffect(() => {
    if (initialValue) {
      setFormData({
        ...emptyForm,
        ...initialValue,
        category: initialValue.category?._id || initialValue.category || '',
        tags: Array.isArray(initialValue.tags) ? initialValue.tags.join(', ') : initialValue.tags || '',
        eventTags: Array.isArray(initialValue.eventTags) ? initialValue.eventTags.join(', ') : initialValue.eventTags || '',
        variants: Array.isArray(initialValue.variants) ? initialValue.variants.map(v=>({...v,price:v.price??'',stock:v.stock??0})) : [],
      });
      // Disable auto-slug sync when editing existing product
      if (initialValue._id) {
        setAutoSlug(false);
      } else {
        setAutoSlug(true);
      }
    }
  }, [initialValue]);

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    const val = type === 'checkbox' ? checked : value;

    setFormData((prev) => {
      const updated = { ...prev, [name]: val };
      if (name === 'name' && autoSlug) {
        updated.slug = slugPreview(val);
      }
      return updated;
    });
  };

  const handleSlugChange = (e) => {
    setAutoSlug(false);
    setFormData((prev) => ({ ...prev, slug: e.target.value }));
  };

  const handleFormSubmit = (e) => {
    e.preventDefault();

    const payload = {
      ...formData,
      price: Number(formData.price),
      compareAtPrice: formData.compareAtPrice ? Number(formData.compareAtPrice) : undefined,
      stock: Number(formData.stock || 0),
      variants: (formData.variants || []).filter(v=>String(v.sku||'').trim()).map(v=>({...v,sku:String(v.sku).trim(),name:String(v.name||'').trim(),price:v.price===''?undefined:Number(v.price),stock:Number(v.stock||0),isActive:v.isActive!==false})),
      sku: formData.sku && formData.sku.trim() ? formData.sku.trim() : undefined,
      tryOnImage: formData.tryOnImage && formData.tryOnImage.trim() ? formData.tryOnImage.trim() : undefined,
      tags: typeof formData.tags === 'string'
        ? formData.tags.split(',').map((t) => t.trim()).filter(Boolean)
        : formData.tags,
      eventTags: typeof formData.eventTags === 'string'
        ? formData.eventTags.split(',').map((t) => t.trim()).filter(Boolean)
        : formData.eventTags,
    };

    onSubmit(payload);
  };

  const isEditing = Boolean(initialValue?._id);

  return (
    <div className="card-surface rounded-2xl p-6 mb-8 border border-[#e8dfd2] shadow-sm bg-white">
      <h2 className="text-xl font-display mb-6 text-[#a17a43]">
        {isEditing ? 'Edit Product' : 'Add New Product'}
      </h2>

      <form onSubmit={handleFormSubmit} className="space-y-6">
        {/* Basic Info */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div>
            <label className="block text-sm font-medium mb-1.5 text-[#655c51]">
              Product Name <span className="text-red-600">*</span>
            </label>
            <input
              type="text"
              name="name"
              required
              value={formData.name}
              onChange={handleChange}
              placeholder="e.g. Royal Emerald Pendant"
              className="w-full bg-white border border-[#e3d9cc] rounded-lg px-4 py-2.5 text-sm text-[#30291f] focus:outline-none focus:border-[#b8935f]"
            />
          </div>

          <div>
            <label className="block text-sm font-medium mb-1.5 text-[#655c51]">
              URL Slug <span className="text-red-600">*</span>
            </label>
            <input
              type="text"
              name="slug"
              required
              value={formData.slug}
              onChange={handleSlugChange}
              placeholder="royal-emerald-pendant"
              className="w-full bg-white border border-[#e3d9cc] rounded-lg px-4 py-2.5 text-sm text-[#30291f] focus:outline-none focus:border-[#b8935f]"
            />
          </div>
        </div>

        {/* Category & Material */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div>
            <label className="block text-sm font-medium mb-1.5 text-[#655c51]">
              Category <span className="text-red-600">*</span>
            </label>
            <select
              name="category"
              required
              value={formData.category}
              onChange={handleChange}
              className="w-full bg-white border border-[#e3d9cc] rounded-lg px-4 py-2.5 text-sm text-[#30291f] focus:outline-none focus:border-[#b8935f]"
            >
              <option value="">Select Category</option>
              {categories.map((cat) => (
                <option key={cat._id} value={cat._id}>
                  {cat.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium mb-1.5 text-[#655c51]">Material</label>
            <input
              type="text"
              name="material"
              value={formData.material}
              onChange={handleChange}
              placeholder="e.g. Gold Plated Alloy, Zircon"
              className="w-full bg-white border border-[#e3d9cc] rounded-lg px-4 py-2.5 text-sm text-[#30291f] focus:outline-none focus:border-[#b8935f]"
            />
          </div>
        </div>

        {/* Price, Compare Price, Stock, SKU */}
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-6">
          <div>
            <label className="block text-sm font-medium mb-1.5 text-[#655c51]">
              Price (PKR) <span className="text-red-600">*</span>
            </label>
            <input
              type="number"
              name="price"
              required
              min="0"
              value={formData.price}
              onChange={handleChange}
              placeholder="2500"
              className="w-full bg-white border border-[#e3d9cc] rounded-lg px-4 py-2.5 text-sm text-[#30291f] focus:outline-none focus:border-[#b8935f]"
            />
          </div>

          <div>
            <label className="block text-sm font-medium mb-1.5 text-[#655c51]">Compare Price</label>
            <input
              type="number"
              name="compareAtPrice"
              min="0"
              value={formData.compareAtPrice}
              onChange={handleChange}
              placeholder="3500"
              className="w-full bg-white border border-[#e3d9cc] rounded-lg px-4 py-2.5 text-sm text-[#30291f] focus:outline-none focus:border-[#b8935f]"
            />
          </div>

          <div>
            <label className="block text-sm font-medium mb-1.5 text-[#655c51]">
              Stock <span className="text-red-600">*</span>
            </label>
            <input
              type="number"
              name="stock"
              required
              min="0"
              value={formData.stock}
              onChange={handleChange}
              placeholder="10"
              className="w-full bg-white border border-[#e3d9cc] rounded-lg px-4 py-2.5 text-sm text-[#30291f] focus:outline-none focus:border-[#b8935f]"
            />
          </div>

          <div>
            <label className="block text-sm font-medium mb-1.5 text-[#655c51]">SKU</label>
            <input
              type="text"
              name="sku"
              value={formData.sku}
              onChange={handleChange}
              placeholder="AUR-EMR-001"
              className="w-full bg-white border border-[#e3d9cc] rounded-lg px-4 py-2.5 text-sm text-[#30291f] focus:outline-none focus:border-[#b8935f]"
            />
          </div>
        </div>

        {/* Variant-level price and inventory */}
        <section className="rounded-xl border border-[#e8dfd2] bg-[#fffdf9] p-4">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3"><div><h3 className="font-medium text-[#30291f]">Product variants</h3><p className="text-xs text-[#85786a]">Optional sizes, finishes, or styles. Each variant needs a unique SKU.</p></div><button type="button" onClick={()=>setFormData(prev=>({...prev,variants:[...(prev.variants||[]),{sku:'',name:'',price:'',stock:0,isActive:true}]}))} className="rounded-full border border-[#b8935f] px-4 py-2 text-xs text-[#72552f]">Add variant</button></div>
          {(formData.variants||[]).map((variant,index)=><div key={variant._id||index} className="mb-3 grid gap-3 rounded-lg border border-[#eee5d9] p-3 sm:grid-cols-2 lg:grid-cols-5"><input aria-label="Variant SKU" placeholder="Variant SKU" required value={variant.sku||''} onChange={e=>setFormData(prev=>({...prev,variants:prev.variants.map((v,i)=>i===index?{...v,sku:e.target.value}:v)}))} className="rounded-lg border border-[#e3d9cc] bg-white px-3 py-2 text-sm text-[#30291f]"/><input aria-label="Variant name" placeholder="Name / size" value={variant.name||''} onChange={e=>setFormData(prev=>({...prev,variants:prev.variants.map((v,i)=>i===index?{...v,name:e.target.value}:v)}))} className="rounded-lg border border-[#e3d9cc] bg-white px-3 py-2 text-sm text-[#30291f]"/><input aria-label="Variant price" type="number" min="0" step="0.01" placeholder="Price override" value={variant.price??''} onChange={e=>setFormData(prev=>({...prev,variants:prev.variants.map((v,i)=>i===index?{...v,price:e.target.value}:v)}))} className="rounded-lg border border-[#e3d9cc] bg-white px-3 py-2 text-sm text-[#30291f]"/><input aria-label="Variant stock" type="number" min="0" step="1" required placeholder="Stock" value={variant.stock??0} onChange={e=>setFormData(prev=>({...prev,variants:prev.variants.map((v,i)=>i===index?{...v,stock:e.target.value}:v)}))} className="rounded-lg border border-[#e3d9cc] bg-white px-3 py-2 text-sm text-[#30291f]"/><div className="flex items-center justify-between gap-2"><label className="flex items-center gap-2 text-xs text-[#655c51]"><input type="checkbox" checked={variant.isActive!==false} onChange={e=>setFormData(prev=>({...prev,variants:prev.variants.map((v,i)=>i===index?{...v,isActive:e.target.checked}:v)}))}/> Active</label><button type="button" onClick={()=>setFormData(prev=>({...prev,variants:prev.variants.filter((_,i)=>i!==index)}))} className="text-xs text-red-700 underline">Remove</button></div></div>)}
          {!formData.variants?.length&&<p className="text-sm text-[#85786a]">No variants configured. The product-level price and stock will be used.</p>}
        </section>

        {/* Description */}
        <div>
          <label className="block text-sm font-medium mb-1.5 text-[#655c51]">
            Description <span className="text-red-600">*</span>
          </label>
          <textarea
            name="description"
            rows="4"
            required
            value={formData.description}
            onChange={handleChange}
            placeholder="Detailed description of the jewelry piece..."
            className="w-full bg-white border border-[#e3d9cc] rounded-lg px-4 py-2.5 text-sm text-[#30291f] focus:outline-none focus:border-[#b8935f]"
          ></textarea>
        </div>

        {/* Try On Type & Event Tags */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div>
            <label className="block text-sm font-medium mb-1.5 text-[#655c51]">Virtual Try-On Type</label>
            <select
              name="tryOnType"
              value={formData.tryOnType}
              onChange={handleChange}
              className="w-full bg-white border border-[#e3d9cc] rounded-lg px-4 py-2.5 text-sm text-[#30291f] focus:outline-none focus:border-[#b8935f]"
            >
              <option value="none">None (No Try-On)</option>
              <option value="earrings">Earrings</option>
              <option value="necklace">Necklace</option>
              <option value="ring">Ring</option>
              <option value="bracelet">Bracelet</option>
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium mb-1.5 text-[#655c51]">
              Event Tags (Comma Separated)
            </label>
            <input
              type="text"
              name="eventTags"
              value={formData.eventTags}
              onChange={handleChange}
              placeholder="eid, mehndi, nikkah, wedding"
              className="w-full bg-white border border-[#e3d9cc] rounded-lg px-4 py-2.5 text-sm text-[#30291f] focus:outline-none focus:border-[#b8935f]"
            />
          </div>
        </div>

        {/* Images Component */}
        <ProductImageUploader
          images={formData.images}
          onImagesChange={(images) => setFormData((prev) => ({ ...prev, images }))}
          tryOnImage={formData.tryOnImage}
          onTryOnImageChange={(tryOnImage) => setFormData((prev) => ({ ...prev, tryOnImage }))}
        />

        {/* Toggles: Featured & Active */}
        <div className="flex items-center gap-8 pt-2">
          <label className="flex items-center gap-3 cursor-pointer">
            <input
              type="checkbox"
              name="isFeatured"
              checked={formData.isFeatured}
              onChange={handleChange}
              className="w-4 h-4 rounded border-gray-700 text-[#a17a43] focus:ring-yellow-500 bg-gray-900"
            />
            <span className="text-sm font-medium text-[#655c51]">Featured Product</span>
          </label>

          <label className="flex items-center gap-3 cursor-pointer">
            <input
              type="checkbox"
              name="isActive"
              checked={formData.isActive}
              onChange={handleChange}
              className="w-4 h-4 rounded border-gray-700 text-[#a17a43] focus:ring-yellow-500 bg-gray-900"
            />
            <span className="text-sm font-medium text-[#655c51]">Active (Visible in Store)</span>
          </label>
          <label className="flex items-center gap-3 cursor-pointer">
            <input
              type="checkbox"
              name="showInHero"
              checked={formData.showInHero}
              onChange={handleChange}
              className="w-4 h-4 rounded border-gray-700 text-[#a17a43] focus:ring-yellow-500 bg-gray-900"
            />
            <span className="text-sm font-medium text-[#655c51]">Show in homepage hero</span>
          </label>
          <label className="flex items-center gap-3">
            <span className="text-sm font-medium text-[#655c51]">Hero order</span>
            <input
              type="number"
              name="heroOrder"
              min="0"
              value={formData.heroOrder}
              onChange={handleChange}
              className="w-20 rounded-lg border px-3 py-2"
            />
          </label>
        </div>

        {/* Submit / Cancel Buttons */}
        <div className="flex items-center justify-end gap-4 pt-4 border-t border-gray-800">
          {isEditing && (
            <button
              type="button"
              onClick={onCancel}
              disabled={submitting}
              className="btn-outline text-sm px-5 py-2.5"
            >
              Cancel Edit
            </button>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="btn-primary text-sm px-6 py-2.5 flex items-center gap-2"
          >
            {submitting ? (
              <>
                <div className="w-4 h-4 border-2 border-black border-t-transparent rounded-full animate-spin"></div>
                <span>Saving...</span>
              </>
            ) : (
              <span>{isEditing ? 'Update Product' : 'Create Product'}</span>
            )}
          </button>
        </div>
      </form>
    </div>
  );
}
