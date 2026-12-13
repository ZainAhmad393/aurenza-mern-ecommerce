import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Gem, Plus, X } from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../../../api/axios';
import useProducts from '../../../hooks/useProducts';
import ProductForm, { emptyForm } from './ProductForm';
import ProductFilters from './ProductFilters';
import ProductTable from './ProductTable';
import ConfirmDialog from './ConfirmDialog';

const AdminProducts = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const {
    products,
    meta,
    filters,
    loading,
    updateFilters,
    createProduct,
    updateProduct,
    deleteProduct,
    bulkSetActive,
  } = useProducts();

  const [categories, setCategories] = useState([]);
  const [editing, setEditing] = useState(null);
  const [formOpen, setFormOpen] = useState(() => searchParams.get('new') === '1');
  const [submitting, setSubmitting] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [formKey, setFormKey] = useState(0);

  useEffect(() => {
    api.get('/categories').then((res) => setCategories(res.data)).catch(() => {});
  }, []);

  useEffect(() => {
    if (searchParams.get('new') === '1') {
      setEditing(null);
      setFormOpen(true);
    }
  }, [searchParams]);

  const handleSubmit = async (payload) => {
    setSubmitting(true);
    try {
      if (editing?._id) {
        await updateProduct(editing._id, payload);
      } else {
        await createProduct(payload);
      }
      setEditing(null);
      setFormOpen(false);
      setFormKey((k) => k + 1);
      if (searchParams.get('new')) {
        searchParams.delete('new');
        setSearchParams(searchParams, { replace: true });
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Save failed');
    } finally {
      setSubmitting(false);
    }
  };

  const handleEdit = (product) => {
    setEditing({
      ...product,
      category: product.category?._id || product.category,
      eventTags: (product.eventTags || []).join(', '),
    });
    setFormOpen(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleQuickEditSave = async (product, updates) => {
    await updateProduct(product._id, {
      name: product.name,
      description: product.description,
      category: product.category?._id || product.category,
      material: product.material || '18k Gold Plated Brass',
      price: Number(updates.price),
      compareAtPrice: updates.compareAtPrice ? Number(updates.compareAtPrice) : 0,
      stock: Number(updates.stock),
      isActive: Boolean(updates.isActive),
      images: product.images || [],
      sku: product.sku || undefined,
      tags: product.tags || [],
      eventTags: product.eventTags || [],
      variants: product.variants || [],
      isFeatured: Boolean(product.isFeatured),
      tryOnType: product.tryOnType || 'none',
    });
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    await deleteProduct(deleteTarget._id);
    setDeleteTarget(null);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium ink-muted inline-flex items-center gap-1.5">
            <Gem size={14} strokeWidth={1.5} aria-hidden="true" />
            <span>Catalogue Management</span>
          </p>
          <h1 className="text-3xl font-display mt-1">Products</h1>
        </div>
        <button
          type="button"
          onClick={() => {
            if (editing) setEditing(null);
            setFormOpen((v) => !v);
          }}
          className={formOpen ? 'btn-secondary' : 'btn-primary'}
        >
          {formOpen ? (
            <>
              <X size={15} strokeWidth={1.5} aria-hidden="true" />
              <span>Close Form</span>
            </>
          ) : (
            <>
              <Plus size={15} strokeWidth={1.5} aria-hidden="true" />
              <span>Add New Product</span>
            </>
          )}
        </button>
      </div>

      {formOpen && (
        <ProductForm
          key={editing?._id || formKey}
          initialValue={editing || emptyForm}
          categories={categories}
          onSubmit={handleSubmit}
          onCancel={() => {
            setEditing(null);
            setFormOpen(false);
          }}
          submitting={submitting}
        />
      )}

      <ProductFilters filters={filters} categories={categories} onChange={updateFilters} />

      <ProductTable
        products={products}
        meta={meta}
        loading={loading}
        onPageChange={(page) => updateFilters({ page })}
        onEdit={handleEdit}
        onQuickSave={handleQuickEditSave}
        onDeleteRequest={setDeleteTarget}
        onBulkSetActive={bulkSetActive}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete product"
        message={`Are you sure you want to delete "${deleteTarget?.name}"? This cannot be undone.`}
        confirmLabel="Delete"
        danger
        onConfirm={confirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
};

export default AdminProducts;