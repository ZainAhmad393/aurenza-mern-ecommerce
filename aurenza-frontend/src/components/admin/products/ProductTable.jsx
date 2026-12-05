import { useState, useMemo, useEffect } from 'react';
import toast from 'react-hot-toast';
import { toggleHeroItem } from '../../../api/hero';
import { formatPKR } from '../../../utils/format';

export default function ProductTable({
  products = [],
  meta = { page: 1, pages: 1, total: 0 },
  loading = false,
  onPageChange,
  onEdit,
  onDeleteRequest,
  onBulkSetActive,
}) {
  const [selectedIds, setSelectedIds] = useState([]);
  const [heroIds, setHeroIds] = useState(
    () => new Set(products.filter((product) => product.showInHero).map((product) => product._id))
  );

  useEffect(() => {
    setHeroIds(new Set(products.filter((product) => product.showInHero).map((product) => product._id)));
  }, [products]);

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
      {selectedIds.length > 0 && (
        <div className="catalogue-alert-brass border-x-0 border-t-0 flex flex-wrap items-center justify-between gap-3">
          <span className="text-sm font-medium">
            {selectedIds.length} {selectedIds.length === 1 ? 'product' : 'products'} selected
          </span>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => handleBulkActiveToggle(true)}
              className="btn-outline"
            >
              Set Active
            </button>
            <button
              type="button"
              onClick={() => handleBulkActiveToggle(false)}
              className="btn-outline"
            >
              Set Inactive
            </button>
          </div>
        </div>
      )}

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
            {loading ? (
              <tr>
                <td colSpan="9" className="py-12 text-center ink-muted">
                  <div className="flex flex-col items-center justify-center gap-2">
                    <span className="admin-spinner" aria-hidden="true" />
                    <span className="text-xs uppercase tracking-[0.14em]">Loading products…</span>
                  </div>
                </td>
              </tr>
            ) : products.length === 0 ? (
              <tr>
                <td colSpan="9" className="py-12 text-center ink-muted">
                  No products found.
                </td>
              </tr>
            ) : (
              products.map((product) => {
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
                          Out of Stock ({product.stock})
                        </span>
                      ) : isLowStock ? (
                        <span className="catalogue-badge-brass">
                          Low Stock ({product.stock})
                        </span>
                      ) : (
                        <span className="catalogue-badge-green">
                          In Stock ({product.stock})
                        </span>
                      )}
                    </td>
                    <td>
                      {product.tryOnType && product.tryOnType !== 'none' ? (
                        <span className="catalogue-badge-ink">{product.tryOnType}</span>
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
                        className={`chip px-3 py-1 min-h-[32px] ${inHero ? 'is-selected' : ''}`}
                        aria-pressed={inHero}
                        onClick={() => quickToggleHero(product)}
                        title={inHero ? 'Remove from hero' : 'Add to hero'}
                      >
                        {inHero ? '★ Hero' : '☆ Hero'}
                      </button>
                    </td>
                    <td className="text-right">
                      <div className="flex items-center justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => onEdit(product)}
                          className="btn-outline px-3 py-1.5 min-h-[34px]"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteRequest(product)}
                          className="text-xs uppercase tracking-[0.12em] ink-oxblood underline px-2 py-1"
                        >
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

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
              className="btn-outline px-3 py-1.5 min-h-[34px]"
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
              className="btn-outline px-3 py-1.5 min-h-[34px]"
            >
              Next
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
