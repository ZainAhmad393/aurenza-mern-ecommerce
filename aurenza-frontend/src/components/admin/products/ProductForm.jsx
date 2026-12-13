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
        eventTags: Array.isArray(initialValue.eventTags)
          ? initialValue.eventTags.join(', ')
          : initialValue.eventTags || '',
        variants: Array.isArray(initialValue.variants)
          ? initialValue.variants.map((v) => ({ ...v, price: v.price ?? '', stock: v.stock ?? 0 }))
          : [],
      });
      setAutoSlug(!initialValue._id);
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
      variants: (formData.variants || [])
        .filter((v) => String(v.sku || '').trim())
        .map((v) => ({
          ...v,
          sku: String(v.sku).trim(),
          name: String(v.name || '').trim(),
          price: v.price === '' ? undefined : Number(v.price),
          stock: Number(v.stock || 0),
          isActive: v.isActive !== false,
        })),
      sku: formData.sku && formData.sku.trim() ? formData.sku.trim() : undefined,
      tryOnImage: formData.tryOnImage && formData.tryOnImage.trim() ? formData.tryOnImage.trim() : undefined,
      tags:
        typeof formData.tags === 'string'
          ? formData.tags.split(',').map((t) => t.trim()).filter(Boolean)
          : formData.tags,
      eventTags:
        typeof formData.eventTags === 'string'
          ? formData.eventTags.split(',').map((t) => t.trim()).filter(Boolean)
          : formData.eventTags,
    };

    onSubmit(payload);
  };

  const isEditing = Boolean(initialValue?._id);

  return (
    <div className="paper-box p-6 mb-8">
      <h2 className="font-display text-2xl mb-6">
        {isEditing ? 'Edit Product' : 'Add New Product'}
      </h2>

      <form onSubmit={handleFormSubmit} className="space-y-6">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div>
            <label className="block text-xs font-medium ink-soft mb-1.5">
              Product Name <span className="ink-oxblood">*</span>
            </label>
            <input
              type="text"
              name="name"
              required
              value={formData.name}
              onChange={handleChange}
              placeholder="e.g. Royal Emerald Pendant"
              className="w-full px-3.5 py-2.5 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-medium ink-soft mb-1.5">
              URL Slug <span className="ink-oxblood">*</span>
            </label>
            <input
              type="text"
              name="slug"
              required
              value={formData.slug}
              onChange={handleSlugChange}
              placeholder="royal-emerald-pendant"
              className="w-full px-3.5 py-2.5 text-sm"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div>
            <label className="block text-xs font-medium ink-soft mb-1.5">
              Category <span className="ink-oxblood">*</span>
            </label>
            <select
              name="category"
              required
              value={formData.category}
              onChange={handleChange}
              className="w-full px-3.5 py-2.5 text-sm"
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
            <label className="block text-xs font-medium ink-soft mb-1.5">Material</label>
            <input
              type="text"
              name="material"
              value={formData.material}
              onChange={handleChange}
              placeholder="e.g. Gold Plated Alloy, Zircon"
              className="w-full px-3.5 py-2.5 text-sm"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-6">
          <div>
            <label className="block text-xs font-medium ink-soft mb-1.5">
              Price (PKR) <span className="ink-oxblood">*</span>
            </label>
            <input
              type="number"
              name="price"
              required
              min="0"
              value={formData.price}
              onChange={handleChange}
              placeholder="2500"
              className="w-full px-3.5 py-2.5 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-medium ink-soft mb-1.5">Compare Price</label>
            <input
              type="number"
              name="compareAtPrice"
              min="0"
              value={formData.compareAtPrice}
              onChange={handleChange}
              placeholder="3500"
              className="w-full px-3.5 py-2.5 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-medium ink-soft mb-1.5">
              Stock <span className="ink-oxblood">*</span>
            </label>
            <input
              type="number"
              name="stock"
              required
              min="0"
              value={formData.stock}
              onChange={handleChange}
              placeholder="10"
              className="w-full px-3.5 py-2.5 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-medium ink-soft mb-1.5">SKU</label>
            <input
              type="text"
              name="sku"
              value={formData.sku}
              onChange={handleChange}
              placeholder="AUR-EMR-001"
              className="w-full px-3.5 py-2.5 text-sm"
            />
          </div>
        </div>

        <section className="border hairline-rule p-4">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="font-display text-lg">Product variants</h3>
              <p className="text-xs ink-muted">
                Optional sizes, finishes, or styles. Each variant needs a unique SKU.
              </p>
            </div>
            <button
              type="button"
              onClick={() =>
                setFormData((prev) => ({
                  ...prev,
                  variants: [...(prev.variants || []), { sku: '', name: '', price: '', stock: 0, isActive: true }],
                }))
              }
              className="btn-secondary"
            >
              Add variant
            </button>
          </div>

          {(formData.variants || []).map((variant, index) => (
            <div
              key={variant._id || index}
              className="mb-3 grid gap-3 border hairline-rule p-3 sm:grid-cols-2 lg:grid-cols-5"
            >
              <input
                aria-label="Variant SKU"
                placeholder="Variant SKU"
                required
                value={variant.sku || ''}
                onChange={(e) =>
                  setFormData((prev) => ({
                    ...prev,
                    variants: prev.variants.map((v, i) => (i === index ? { ...v, sku: e.target.value } : v)),
                  }))
                }
                className="px-3 py-2 text-sm"
              />
              <input
                aria-label="Variant name"
                placeholder="Name / size"
                value={variant.name || ''}
                onChange={(e) =>
                  setFormData((prev) => ({
                    ...prev,
                    variants: prev.variants.map((v, i) => (i === index ? { ...v, name: e.target.value } : v)),
                  }))
                }
                className="px-3 py-2 text-sm"
              />
              <input
                aria-label="Variant price"
                type="number"
                min="0"
                step="0.01"
                placeholder="Price override"
                value={variant.price ?? ''}
                onChange={(e) =>
                  setFormData((prev) => ({
                    ...prev,
                    variants: prev.variants.map((v, i) => (i === index ? { ...v, price: e.target.value } : v)),
                  }))
                }
                className="px-3 py-2 text-sm"
              />
              <input
                aria-label="Variant stock"
                type="number"
                min="0"
                step="1"
                required
                placeholder="Stock"
                value={variant.stock ?? 0}
                onChange={(e) =>
                  setFormData((prev) => ({
                    ...prev,
                    variants: prev.variants.map((v, i) => (i === index ? { ...v, stock: e.target.value } : v)),
                  }))
                }
                className="px-3 py-2 text-sm"
              />
              <div className="flex items-center justify-between gap-2">
                <label className="flex items-center gap-2 text-xs ink-soft">
                  <input
                    type="checkbox"
                    checked={variant.isActive !== false}
                    onChange={(e) =>
                      setFormData((prev) => ({
                        ...prev,
                        variants: prev.variants.map((v, i) =>
                          i === index ? { ...v, isActive: e.target.checked } : v
                        ),
                      }))
                    }
                  />
                  Active
                </label>
                <button
                  type="button"
                  onClick={() =>
                    setFormData((prev) => ({
                      ...prev,
                      variants: prev.variants.filter((_, i) => i !== index),
                    }))
                  }
                  className="text-xs font-medium ink-oxblood underline"
                >
                  Remove
                </button>
              </div>
            </div>
          ))}

          {!formData.variants?.length && (
            <p className="text-sm ink-muted">
              No variants configured. The product-level price and stock will be used.
            </p>
          )}
        </section>

        <div>
          <label className="block text-xs font-medium ink-soft mb-1.5">
            Description <span className="ink-oxblood">*</span>
          </label>
          <textarea
            name="description"
            rows="4"
            required
            value={formData.description}
            onChange={handleChange}
            placeholder="Detailed description of the jewellery piece…"
            className="w-full px-3.5 py-2.5 text-sm"
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div>
            <label className="block text-xs font-medium ink-soft mb-1.5">Virtual Try-On Type</label>
            <select
              name="tryOnType"
              value={formData.tryOnType}
              onChange={handleChange}
              className="w-full px-3.5 py-2.5 text-sm"
            >
              <option value="none">None (No Try-On)</option>
              <option value="earrings">Earrings</option>
              <option value="necklace">Necklace</option>
              <option value="ring">Ring</option>
              <option value="bracelet">Bracelet</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium ink-soft mb-1.5">Event Tags (Comma Separated)</label>
            <input
              type="text"
              name="eventTags"
              value={formData.eventTags}
              onChange={handleChange}
              placeholder="eid, mehndi, nikkah, wedding"
              className="w-full px-3.5 py-2.5 text-sm"
            />
          </div>
        </div>

        <ProductImageUploader
          images={formData.images}
          onImagesChange={(images) => setFormData((prev) => ({ ...prev, images }))}
          tryOnImage={formData.tryOnImage}
          onTryOnImageChange={(tryOnImage) => setFormData((prev) => ({ ...prev, tryOnImage }))}
        />

        <div className="flex flex-wrap items-center gap-6 pt-2">
          <label className="flex items-center gap-2.5 cursor-pointer text-sm">
            <input
              type="checkbox"
              name="isFeatured"
              checked={formData.isFeatured}
              onChange={handleChange}
            />
            <span>Featured Product</span>
          </label>

          <label className="flex items-center gap-2.5 cursor-pointer text-sm">
            <input
              type="checkbox"
              name="isActive"
              checked={formData.isActive}
              onChange={handleChange}
            />
            <span>Active (Visible in Store)</span>
          </label>

          <label className="flex items-center gap-2.5 cursor-pointer text-sm">
            <input
              type="checkbox"
              name="showInHero"
              checked={formData.showInHero}
              onChange={handleChange}
            />
            <span>Show in homepage hero</span>
          </label>

          <label className="flex items-center gap-2.5 text-sm">
            <span className="text-xs font-medium ink-soft">Hero order</span>
            <input
              type="number"
              name="heroOrder"
              min="0"
              value={formData.heroOrder}
              onChange={handleChange}
              className="w-20 px-3 py-2 text-sm"
            />
          </label>
        </div>

        <div className="flex items-center justify-end gap-4 pt-4 border-t hairline-rule">
          {isEditing && (
            <button type="button" onClick={onCancel} disabled={submitting} className="btn-secondary">
              Cancel Edit
            </button>
          )}

          <button type="submit" disabled={submitting} className="btn-primary">
            {submitting ? (
              <>
                <span className="admin-spinner admin-spinner--sm" aria-hidden="true" />
                <span>Saving…</span>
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
