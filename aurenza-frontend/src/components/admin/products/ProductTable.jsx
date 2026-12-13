import { useState, useMemo, useEffect } from 'react';
import toast from 'react-hot-toast';
import {
  AlertTriangle,
  Check,
  Gem,
  LayoutGrid,
  Pencil,
  Star,
  Table,
  Trash2,
  Zap,
} from 'lucide-react';
import { toggleHeroItem } from '../../../api/hero';
import { formatPKR } from '../../../utils/format';

export default function ProductTable({
  products = [],
  meta = { page: 1, pages: 1, total: 0 },
  loading = false,
  onPageChange,
  onEdit,
  onQuickSave,
  onDeleteRequest,
  onBulkSetActive,
}) {
  const [viewMode, setViewMode] = useState('table'); // 'table' | 'grid'
  const [selectedIds, setSelectedIds] = useState([]);
  const [heroIds, setHeroIds] = useState(
    () => new Set(products.filter((product) => product.showInHero).map((product) => product._id))
  );
  const [quickTarget, setQuickTarget] = useState(null);
  const [quickForm, setQuickForm] = useState({ price: '', compareAtPrice: '', stock: '', isActive: true });
  const [quickSaving, setQuickSaving] = useState(false);

  useEffect(() => {
    setHeroIds(new Set(products.filter((product) => product.showInHero).map((product) => product._id)));
  }, [products]);

  const openQuickEdit = (product) => {
    setQuickTarget(product);
    setQuickForm({
      price: String(product.price ?? 0),
      compareAtPrice: product.compareAtPrice ? String(product.compareAtPrice) : '',
      stock: String(product.stock ?? 0),
      isActive: product.isActive !== false,
    });
  };

  const submitQuickEdit = async (e) => {
    e.preventDefault();
    if (!quickTarget || !onQuickSave) return;
    setQuickSaving(true);
    try {
      await onQuickSave(quickTarget, quickForm);
      setQuickTarget(null);
    } catch (err) {
      toast.error(err?.userMessage || err?.response?.data?.message || 'Quick update failed.');
    } finally {
      setQuickSaving(false);
    }
  };

  const quickToggleHero = async (product) => {
    const previous = heroIds.has(product._id);
    setHeroIds((current) => {
      const next = new Set(current);
      previous ? next.delete(product._id) : next.add(product._id);
      return next;
    });
    try {
      await toggleHeroItem('products', product._id);
      toast.success(previous ? 'Removed from hero.' : 'Added to hero.');
    } catch (error) {
      setHeroIds((current) => {
        const next = new Set(current);
        previous ? next.add(product._id) : next.delete(product._id);
        return next;
      });
      toast.error(error.userMessage || 'Could not update hero.');
    }
  };

  const isAllSelected = useMemo(() => {
    if (products.length === 0) return false;
    return products.every((p) => selectedIds.includes(p._id));
  }, [products, selectedIds]);

  const handleSelectAll = (e) => {
    if (e.target.checked) {
      setSelectedIds(products.map((p) => p._id));
    } else {
      setSelectedIds([]);
    }
  };

  const handleSelectOne = (id) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleBulkActiveToggle = (isActive) => {
    if (selectedIds.length === 0) return;
    onBulkSetActive(selectedIds, isActive);
    setSelectedIds([]);
  };

  return (
    <div className="paper-box overflow-hidden">
      {/* Toolbar: Count + Grid/Table View Toggle */}
      <div className="px-5 py-3.5 border-b hairline-rule flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs font-medium ink-muted">
          {meta.total || products.length} studio pieces listed (PKR)
        </p>
        <div className="flex items-center gap-2" role="group" aria-label="Product display mode">
          <button
            type="button"
            onClick={() => setViewMode('table')}
            aria-pressed={viewMode === 'table'}
            className={`chip inline-flex items-center gap-1.5 px-3 py-1 min-h-[34px] ${viewMode === 'table' ? 'is-selected' : ''}`}
          >
            <Table className="w-3.5 h-3.5" strokeWidth={1.5} aria-hidden="true" />
            <span>Table</span>
          </button>
          <button
            type="button"
            onClick={() => setViewMode('grid')}
            aria-pressed={viewMode === 'grid'}
            className={`chip inline-flex items-center gap-1.5 px-3 py-1 min-h-[34px] ${viewMode === 'grid' ? 'is-selected' : ''}`}
          >
            <LayoutGrid className="w-3.5 h-3.5" strokeWidth={1.5} aria-hidden="true" />
            <span>Grid</span>
          </button>
        </div>
      </div>

      {selectedIds.length > 0 && (
        <div className="catalogue-alert-brass border-x-0 border-t-0 flex flex-wrap items-center justify-between gap-3">
          <span className="text-sm font-medium">
            {selectedIds.length} {selectedIds.length === 1 ? 'product' : 'products'} selected
          </span>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => handleBulkActiveToggle(true)}
              className="btn-secondary btn-compact inline-flex items-center gap-1.5"
            >
              <Check className="w-3.5 h-3.5" strokeWidth={1.5} aria-hidden="true" />
              <span>Set Active</span>
            </button>
            <button
              type="button"
              onClick={() => handleBulkActiveToggle(false)}
              className="btn-secondary btn-compact"
            >
              Set Inactive
            </button>
          </div>
        </div>
      )}

      {loading ? (
        <div className="p-6 grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="paper-box p-4 space-y-3">
              <div className="skeleton-block h-36 w-full" />
              <div className="skeleton-block h-4 w-3/4" />
              <div className="skeleton-block h-3 w-1/2" />
            </div>
          ))}
        </div>
      ) : products.length === 0 ? (
        <div className="py-14 px-6 text-center ink-muted">
          <p className="font-display text-xl mb-1">No products match these filters.</p>
          <p className="text-xs">Try clearing your search or adding a new jewellery piece.</p>
        </div>
      ) : viewMode === 'grid' ? (
        <div className="p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {products.map((product) => {
            const isSelected = selectedIds.includes(product._id);
            const isOutOfStock = product.stock <= 0;
            const isLowStock = product.stock > 0 && product.stock <= 5;
            const inHero = heroIds.has(product._id);

            return (
              <div
                key={product._id}
                className="paper-box overflow-hidden flex flex-col justify-between p-3.5 gap-3"
              >
                <div>
                  <div className="relative aspect-[4/4.2] rounded-[var(--radius)] overflow-hidden bg-[var(--color-surface-subtle)] mb-3">
                    {product.images?.[0] ? (
                      <img
                        src={product.images[0]}
                        alt={product.name}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="w-full h-full grid place-items-center text-xs ink-muted">
                        No Image
                      </div>
                    )}
                    <label className="absolute top-2.5 left-2.5 bg-[var(--color-bg)] rounded-[var(--radius)] p-1 border hairline-rule cursor-pointer flex items-center">
                      <input
                        type="checkbox"
                        checked={isSelected}
                        onChange={() => handleSelectOne(product._id)}
                        aria-label={`Select ${product.name}`}
                      />
                    </label>
                    <button
                      type="button"
                      onClick={() => quickToggleHero(product)}
                      className={`chip inline-flex items-center gap-1 absolute top-2.5 right-2.5 px-2.5 py-0.5 min-h-[28px] text-[11px] ${
                        inHero ? 'is-selected' : ''
                      }`}
                    >
                      {inHero ? (
                        <>
                          <Star className="w-3 h-3 fill-current" strokeWidth={1.5} aria-hidden="true" />
                          <span>In Hero</span>
                        </>
                      ) : (
                        'Set Hero'
                      )}
                    </button>
                  </div>

                  <p className="text-xs font-medium text-[var(--color-accent-text)]">
                    {product.category?.name || 'Uncategorized'}
                  </p>
                  <p className="font-display text-lg leading-snug mt-0.5 truncate" title={product.name}>
                    {product.name}
                  </p>
                  <div className="flex items-baseline gap-2 mt-1.5">
                    <span className="font-semibold text-sm">{formatPKR(product.price)}</span>
                    {product.compareAtPrice > product.price && (
                      <span className="text-xs ink-muted line-through">
                        {formatPKR(product.compareAtPrice)}
                      </span>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-1.5 mt-2">
                    {isOutOfStock ? (
                      <span className="catalogue-badge-oxblood">Out ({product.stock})</span>
                    ) : isLowStock ? (
                      <span className="catalogue-badge-brass inline-flex items-center gap-1">
                        <AlertTriangle className="w-3 h-3" strokeWidth={1.5} aria-hidden="true" />
                        <span>{product.stock} left</span>
                      </span>
                    ) : (
                      <span className="catalogue-badge-green">Stock: {product.stock}</span>
                    )}
                    <span className={product.isActive !== false ? 'catalogue-badge-green' : 'catalogue-badge-ink'}>
                      {product.isActive !== false ? 'Active' : 'Inactive'}
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-2.5 border-t hairline-rule">
                  {onQuickSave && (
                    <button
                      type="button"
                      onClick={() => openQuickEdit(product)}
                      className="btn-secondary btn-compact flex-1 inline-flex items-center justify-center gap-1.5"
                    >
                      <Zap className="w-3.5 h-3.5" strokeWidth={1.5} aria-hidden="true" />
                      <span>Quick Edit</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => onEdit(product)}
                    className="btn-secondary btn-compact inline-flex items-center gap-1.5"
                  >
                    <Pencil className="w-3.5 h-3.5" strokeWidth={1.5} aria-hidden="true" />
                    <span>Edit</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteRequest(product)}
                    className="btn-secondary btn-compact ink-oxblood inline-flex items-center gap-1.5"
                    aria-label={`Delete ${product.name}`}
                  >
                    <Trash2 className="w-3.5 h-3.5" strokeWidth={1.5} aria-hidden="true" />
                    <span>Delete</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="admin-table">
            <thead>
              <tr>
                <th className="w-10">
                  <input
                    type="checkbox"
                    checked={isAllSelected}
                    onChange={handleSelectAll}
                    aria-label="Select all products"
                  />
                </th>
                <th>Product</th>
                <th>Category</th>
                <th>Price</th>
                <th>Stock</th>
                <th>Try-On</th>
                <th>Status</th>
                <th>Hero</th>
                <th className="text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {products.map((product) => {
                const isSelected = selectedIds.includes(product._id);
                const isOutOfStock = product.stock <= 0;
                const isLowStock = product.stock > 0 && product.stock <= 5;
                const inHero = heroIds.has(product._id);

                return (
                  <tr key={product._id}>
                    <td>
                      <input
                        type="checkbox"
                        checked={isSelected}
                        onChange={() => handleSelectOne(product._id)}
                        aria-label={`Select ${product.name}`}
                      />
                    </td>
                    <td>
                      <div className="flex items-center gap-3">
                        <div className="w-12 h-12 bag-drawer-thumb overflow-hidden flex-shrink-0 flex items-center justify-center">
                          {product.images?.[0] ? (
                            <img
                              src={product.images[0]}
                              alt={product.name}
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <span className="text-[11px] ink-muted">—</span>
                          )}
                        </div>
                        <div>
                          <p className="font-medium">{product.name}</p>
                          <div className="flex flex-wrap items-center gap-2 text-xs ink-muted">
                            {product.sku && <span>SKU: {product.sku}</span>}
                            <span>slug: {product.slug}</span>
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="ink-soft">
                      {product.category?.name || 'Uncategorized'}
                    </td>
                    <td className="font-medium">
                      {formatPKR(product.price)}
                      {product.compareAtPrice > product.price && (
                        <span className="block text-xs ink-muted line-through">
                          {formatPKR(product.compareAtPrice)}
                        </span>
                      )}
                    </td>
                    <td>
                      {isOutOfStock ? (
                        <span className="catalogue-badge-oxblood">
                          Out ({product.stock})
                        </span>
                      ) : isLowStock ? (
                        <span className="catalogue-badge-brass inline-flex items-center gap-1">
                          <AlertTriangle className="w-3 h-3" strokeWidth={1.5} aria-hidden="true" />
                          <span>Low ({product.stock})</span>
                        </span>
                      ) : (
                        <span className="catalogue-badge-green">
                          In Stock ({product.stock})
                        </span>
                      )}
                    </td>
                    <td>
                      {product.tryOnType && product.tryOnType !== 'none' ? (
                        <span className="catalogue-badge-ink inline-flex items-center gap-1">
                          <Gem className="w-3 h-3" strokeWidth={1.5} aria-hidden="true" />
                          <span>{product.tryOnType}</span>
                        </span>
                      ) : (
                        <span className="text-xs ink-muted">—</span>
                      )}
                    </td>
                    <td>
                      {product.isActive !== false ? (
                        <span className="catalogue-badge-green">Active</span>
                      ) : (
                        <span className="catalogue-badge-ink">Inactive</span>
                      )}
                    </td>
                    <td>
                      <button
                        type="button"
                        className={`chip inline-flex items-center gap-1 px-3 py-1 min-h-[32px] ${inHero ? 'is-selected' : ''}`}
                        aria-pressed={inHero}
                        onClick={() => quickToggleHero(product)}
                        title={inHero ? 'Remove from hero' : 'Add to hero'}
                      >
                        {inHero ? (
                          <>
                            <Star className="w-3 h-3 fill-current" strokeWidth={1.5} aria-hidden="true" />
                            <span>In Hero</span>
                          </>
                        ) : (
                          'Set Hero'
                        )}
                      </button>
                    </td>
                    <td className="text-right">
                      <div className="flex items-center justify-end gap-2">
                        {onQuickSave && (
                          <button
                            type="button"
                            onClick={() => openQuickEdit(product)}
                            className="btn-secondary btn-compact inline-flex items-center gap-1"
                          >
                            <Zap className="w-3.5 h-3.5" strokeWidth={1.5} aria-hidden="true" />
                            <span>Quick</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => onEdit(product)}
                          className="btn-secondary btn-compact inline-flex items-center gap-1"
                        >
                          <Pencil className="w-3.5 h-3.5" strokeWidth={1.5} aria-hidden="true" />
                          <span>Edit</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteRequest(product)}
                          className="text-xs font-medium ink-oxblood underline px-2 py-1 inline-flex items-center gap-1"
                        >
                          <Trash2 className="w-3.5 h-3.5" strokeWidth={1.5} aria-hidden="true" />
                          <span>Delete</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {meta.pages > 1 && (
        <div className="px-6 py-4 border-t hairline-rule flex items-center justify-between text-xs ink-muted">
          <span>
            Showing page {meta.page} of {meta.pages} ({meta.total} products)
          </span>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onPageChange(meta.page - 1)}
              disabled={meta.page <= 1}
              className="btn-secondary btn-compact"
            >
              Prev
            </button>
            <span className="px-3 font-medium">
              {meta.page} / {meta.pages}
            </span>
            <button
              type="button"
              onClick={() => onPageChange(meta.page + 1)}
              disabled={meta.page >= meta.pages}
              className="btn-secondary btn-compact"
            >
              Next
            </button>
          </div>
        </div>
      )}

      {/* Quick Inline Edit Modal */}
      {quickTarget && (
        <div
          className="admin-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label={`Quick edit ${quickTarget.name}`}
          onClick={(e) => {
            if (e.target === e.currentTarget) setQuickTarget(null);
          }}
        >
          <form onSubmit={submitQuickEdit} className="admin-modal max-w-md p-6 space-y-4">
            <div className="flex items-center justify-between border-b hairline-rule pb-3">
              <div>
                <p className="text-xs font-medium ink-muted">Quick Edit (PKR)</p>
                <h2 className="font-display text-2xl">{quickTarget.name}</h2>
              </div>
              <button
                type="button"
                onClick={() => setQuickTarget(null)}
                className="btn-secondary btn-compact"
              >
                Close
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="qe-price" className="block text-xs font-medium ink-soft mb-1.5">
                  Price (Rs.) *
                </label>
                <input
                  id="qe-price"
                  type="number"
                  min="1"
                  required
                  value={quickForm.price}
                  onChange={(e) => setQuickForm((f) => ({ ...f, price: e.target.value }))}
                  className="w-full px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label htmlFor="qe-compare" className="block text-xs font-medium ink-soft mb-1.5">
                  Compare-At (Rs.)
                </label>
                <input
                  id="qe-compare"
                  type="number"
                  min="0"
                  value={quickForm.compareAtPrice}
                  onChange={(e) => setQuickForm((f) => ({ ...f, compareAtPrice: e.target.value }))}
                  className="w-full px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div>
              <label htmlFor="qe-stock" className="block text-xs font-medium ink-soft mb-1.5">
                Stock Quantity *
              </label>
              <input
                id="qe-stock"
                type="number"
                min="0"
                required
                value={quickForm.stock}
                onChange={(e) => setQuickForm((f) => ({ ...f, stock: e.target.value }))}
                className="w-full px-3 py-2 text-sm"
              />
            </div>

            <label className="flex items-center gap-2 text-sm cursor-pointer">
              <input
                type="checkbox"
                checked={quickForm.isActive}
                onChange={(e) => setQuickForm((f) => ({ ...f, isActive: e.target.checked }))}
              />
              <span>Visible &amp; active in storefront catalogue</span>
            </label>

            <div className="flex justify-end gap-3 pt-2">
              <button type="button" onClick={() => setQuickTarget(null)} className="btn-secondary">
                Cancel
              </button>
              <button type="submit" disabled={quickSaving} className="btn-primary inline-flex items-center gap-1.5">
                {quickSaving ? (
                  'Saving…'
                ) : (
                  <>
                    <Check className="w-3.5 h-3.5" strokeWidth={1.5} aria-hidden="true" />
                    <span>Save Changes</span>
                  </>
                )}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
