import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import api from '../../../api/axios';
import useProducts from '../../../hooks/useProducts';
import ProductForm, { emptyForm } from './ProductForm';
import ProductFilters from './ProductFilters';
import ProductTable from './ProductTable';
import ConfirmDialog from './ConfirmDialog';

const AdminProducts = () => {
  const {
    products, meta, filters, loading,
    updateFilters, createProduct, updateProduct, deleteProduct, bulkSetActive,
  } = useProducts();

  const [categories, setCategories] = useState([]);
  const [editing, setEditing] = useState(null); // null = create mode, object = edit mode
  const [submitting, setSubmitting] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [formKey, setFormKey] = useState(0);

  useEffect(() => {
    api.get('/categories').then((res) => setCategories(res.data)).catch(() => { });
  }, []);

  const handleSubmit = async (payload) => {
    setSubmitting(true);
    try {
      if (editing?._id) {
        await updateProduct(editing._id, payload);
      } else {
        await createProduct(payload);
      }
      setEditing(null);
      setFormKey((k) => k + 1);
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
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    await deleteProduct(deleteTarget._id);
    setDeleteTarget(null);
  };

  return (
    <div>
      <h1 className="text-3xl font-display mb-8">Products</h1>

      <ProductForm
        key={editing?._id || formKey}
        initialValue={editing || emptyForm}
        categories={categories}
        onSubmit={handleSubmit}
        onCancel={() => setEditing(null)}
        submitting={submitting}
      />

      <ProductFilters filters={filters} categories={categories} onChange={updateFilters} />

      <ProductTable
        products={products}
        meta={meta}
        loading={loading}
        onPageChange={(page) => updateFilters({ page })}
        onEdit={handleEdit}
        onDeleteRequest={setDeleteTarget}
        onBulkSetActive={bulkSetActive}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete product"
        message={`Are you sure you want to delete "${deleteTarget?.name}"? This also removes its images from Cloudinary and cannot be undone.`}
        confirmLabel="Delete"
        danger
        onConfirm={confirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
};

export default AdminProducts;