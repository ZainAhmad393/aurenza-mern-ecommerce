import { useState, useMemo, useEffect } from 'react';
import { FiEdit2, FiTrash2, FiEye, FiCheckCircle, FiXCircle, FiChevronLeft, FiChevronRight, FiStar } from 'react-icons/fi';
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
  const [heroIds, setHeroIds] = useState(() => new Set(products.filter((product) => product.showInHero).map((product) => product._id)));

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
    <div className="card-surface rounded-2xl border border-gray-800 overflow-hidden shadow-xl">
      {/* Bulk Toolbar */}
      {selectedIds.length > 0 && (
        <div className="bg-yellow-500/10 border-b border-yellow-500/30 px-6 py-3 flex items-center justify-between">
          <span className="text-sm font-medium text-yellow-400">
            {selectedIds.length} {selectedIds.length === 1 ? 'product' : 'products'} selected
          </span>
          <div className="flex items-center gap-3">
            <button
              onClick={() => handleBulkActiveToggle(true)}
              className="btn-outline text-xs px-3 py-1.5 flex items-center gap-1.5 border-green-500/40 text-green-400 hover:bg-green-500/20"
            >
              <FiCheckCircle size={14} /> Set Active
            </button>
            <button
              onClick={() => handleBulkActiveToggle(false)}
              className="btn-outline text-xs px-3 py-1.5 flex items-center gap-1.5 border-red-500/40 text-red-400 hover:bg-red-500/20"
            >
              <FiXCircle size={14} /> Set Inactive
            </button>
          </div>
        </div>
      )}

      {/* Table Container */}
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-gray-800 bg-gray-900/50 text-xs uppercase tracking-wider text-gray-400">
              <th className="py-4 px-4 w-10">
                <input
                  type="checkbox"
                  checked={isAllSelected}
                  onChange={handleSelectAll}
                  className="w-4 h-4 rounded border-gray-700 text-yellow-500 focus:ring-yellow-500 bg-gray-900"
                />
              </th>
              <th className="py-4 px-4">Product</th>
              <th className="py-4 px-4">Category</th>
              <th className="py-4 px-4">Price</th>
              <th className="py-4 px-4">Stock</th>
              <th className="py-4 px-4">Try-On</th>
              <th className="py-4 px-4">Status</th>
              <th className="py-4 px-4">Hero</th>
              <th className="py-4 px-4 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-800 text-sm">
            {loading ? (
              <tr>
                <td colSpan="9" className="py-12 text-center text-gray-400">
                  <div className="flex flex-col items-center justify-center gap-2">
                    <div className="w-8 h-8 border-2 border-yellow-500 border-t-transparent rounded-full animate-spin"></div>
                    <span className="text-xs">Loading products...</span>
                  </div>
                </td>
              </tr>
            ) : products.length === 0 ? (
              <tr>
                <td colSpan="9" className="py-12 text-center text-gray-400">
                  No products found.
                </td>
              </tr>
            ) : (
              products.map((product) => {
                const isSelected = selectedIds.includes(product._id);
                const isOutOfStock = product.stock <= 0;
                const isLowStock = product.stock > 0 && product.stock <= 5;

                return (
                  <tr
                    key={product._id}
                    className={`hover:bg-gray-800/40 transition-colors ${
                      isSelected ? 'bg-yellow-500/5' : ''
                    }`}
                  >
                    <td className="py-3 px-4">
                      <input
                        type="checkbox"
                        checked={isSelected}
                        onChange={() => handleSelectOne(product._id)}
                        className="w-4 h-4 rounded border-gray-700 text-yellow-500 focus:ring-yellow-500 bg-gray-900"
                      />
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-3">
                        <div className="w-12 h-12 rounded-lg bg-gray-900 border border-gray-800 overflow-hidden flex-shrink-0 flex items-center justify-center">
                          {product.images?.[0] ? (
                            <img
                              src={product.images[0]}
                              alt={product.name}
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <FiEye className="text-gray-600" />
                          )}
                        </div>
                        <div>
                          <p className="font-medium text-white">{product.name}</p>
                          <div className="flex items-center gap-2 text-xs text-gray-400">
                            {product.sku && <span>SKU: {product.sku}</span>}
                            <span>slug: {product.slug}</span>
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-4 text-gray-300">
                      {product.category?.name || 'Uncategorized'}
                    </td>
                    <td className="py-3 px-4 font-medium text-yellow-500">
                      {formatPKR(product.price)}
                      {product.compareAtPrice > product.price && (
                        <span className="block text-xs text-gray-500 line-through">
                          {formatPKR(product.compareAtPrice)}
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-4">
                      {isOutOfStock ? (
                        <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-red-500/10 text-red-400 border border-red-500/20">
                          Out of Stock ({product.stock})
                        </span>
                      ) : isLowStock ? (
                        <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-yellow-500/10 text-yellow-400 border border-yellow-500/20">
                          Low Stock ({product.stock})
                        </span>
                      ) : (
                        <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-green-500/10 text-green-400 border border-green-500/20">
                          In Stock ({product.stock})
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-4">
                      {product.tryOnType && product.tryOnType !== 'none' ? (
                        <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-purple-500/10 text-purple-400 border border-purple-500/20 capitalize">
                          {product.tryOnType}
                        </span>
                      ) : (
                        <span className="text-xs text-gray-500">—</span>
                      )}
                    </td>
                    <td className="py-3 px-4">
                      {product.isActive !== false ? (
                        <span className="inline-flex items-center gap-1 text-xs text-green-400 font-medium">
                          <span className="w-1.5 h-1.5 rounded-full bg-green-500"></span> Active
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-xs text-gray-500 font-medium">
                          <span className="w-1.5 h-1.5 rounded-full bg-gray-500"></span> Inactive
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-4">
                      <button
                        type="button"
                        className="inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-xs"
                        style={{ borderColor: heroIds.has(product._id) ? 'var(--champagne-gold)' : 'var(--border-subtle)', color: heroIds.has(product._id) ? 'var(--text-gold)' : 'var(--text-muted)' }}
                        aria-pressed={heroIds.has(product._id)}
                        onClick={() => quickToggleHero(product)}
                        title={heroIds.has(product._id) ? 'Remove from hero' : 'Add to hero'}
                      >
                        <FiStar fill={heroIds.has(product._id) ? 'currentColor' : 'none'} size={14} />
                        Hero
                      </button>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="flex items-center justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => onEdit(product)}
                          className="p-2 rounded-lg text-gray-400 hover:text-yellow-400 hover:bg-gray-800 transition-colors"
                          title="Edit product"
                        >
                          <FiEdit2 size={16} />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteRequest(product)}
                          className="p-2 rounded-lg text-gray-400 hover:text-red-400 hover:bg-gray-800 transition-colors"
                          title="Delete product"
                        >
                          <FiTrash2 size={16} />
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

      {/* Pagination Footer */}
      {meta.pages > 1 && (
        <div className="px-6 py-4 border-t border-gray-800 flex items-center justify-between text-xs text-gray-400">
          <span>
            Showing page {meta.page} of {meta.pages} ({meta.total} products)
          </span>

          <div className="flex items-center gap-2">
            <button
              onClick={() => onPageChange(meta.page - 1)}
              disabled={meta.page <= 1}
              className="p-2 rounded-lg border border-gray-800 hover:bg-gray-800 disabled:opacity-40 disabled:cursor-not-allowed text-white"
            >
              <FiChevronLeft size={16} />
            </button>
            <span className="px-3 font-medium text-white">
              {meta.page} / {meta.pages}
            </span>
            <button
              onClick={() => onPageChange(meta.page + 1)}
              disabled={meta.page >= meta.pages}
              className="p-2 rounded-lg border border-gray-800 hover:bg-gray-800 disabled:opacity-40 disabled:cursor-not-allowed text-white"
            >
              <FiChevronRight size={16} />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
