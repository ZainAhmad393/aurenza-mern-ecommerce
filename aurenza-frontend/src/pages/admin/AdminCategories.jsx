import { useCallback, useEffect, useState } from 'react';
import { Star } from 'lucide-react';
import api from '../../api/axios';
import toast from 'react-hot-toast';
import ConfirmDialog from '../../components/admin/products/ConfirmDialog';

const empty = { name: '', slug: '', description: '', image: '', heroImage: '', heroOrder: 0, showInHero: false, tryOnType: 'none', isActive: true };

export default function AdminCategories() {
  const [items, setItems] = useState([]);
  const [form, setForm] = useState(empty);
  const [editing, setEditing] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [archiveTarget, setArchiveTarget] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const response = await api.get('/categories/admin/all');
      setItems(response.data || []);
    } catch (loadError) {
      setError(loadError.userMessage || 'Could not load categories.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const submit = async (event) => {
    event.preventDefault();
    try {
      if (editing) await api.put(`/categories/${editing}`, form);
      else await api.post('/categories', form);
      toast.success(editing ? 'Category updated.' : 'Category created.');
      setForm(empty);
      setEditing('');
      load();
    } catch (saveError) {
      toast.error(saveError.userMessage || 'Could not save category.');
    }
  };

  const edit = (category) => {
    setEditing(category._id);
    setForm({
      name: category.name || '',
      slug: category.slug || '',
      description: category.description || '',
      image: category.image || '',
      heroImage: category.heroImage || '',
      heroOrder: category.heroOrder || 0,
      showInHero: category.showInHero === true,
      tryOnType: category.tryOnType || 'none',
      isActive: category.isActive !== false,
    });
  };

  const confirmArchive = async () => {
    if (!archiveTarget) return;
    try {
      await api.delete(`/categories/${archiveTarget._id}`);
      toast.success('Category updated.');
      setArchiveTarget(null);
      load();
    } catch (deleteError) {
      toast.error(deleteError.userMessage || 'Could not delete category.');
      setArchiveTarget(null);
    }
  };

  return (
    <div>
      <h1 className="mb-2 text-3xl font-display">Categories</h1>
      <p className="mb-6 text-sm ink-muted">Manage storefront categories and hero selections.</p>
      <form onSubmit={submit} className="paper-box mb-7 p-5">
        <h2 className="mb-4 font-display text-xl">{editing ? 'Edit category' : 'Create category'}</h2>
        <div className="grid gap-3 md:grid-cols-2">
          <input
            className="p-3 text-sm"
            required
            placeholder="Category name"
            value={form.name}
            onChange={(event) =>
              setForm({
                ...form,
                name: event.target.value,
                slug: editing
                  ? form.slug
                  : event.target.value.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''),
              })
            }
          />
          <input
            className="p-3 text-sm"
            required
            pattern="[a-z0-9]+(?:-[a-z0-9]+)*"
            placeholder="slug-like-this"
            value={form.slug}
            onChange={(event) => setForm({ ...form, slug: event.target.value })}
          />
          <input
            className="p-3 text-sm"
            placeholder="Image URL (https)"
            value={form.image}
            onChange={(event) => setForm({ ...form, image: event.target.value })}
          />
          <input
            className="p-3 text-sm"
            placeholder="Hero image URL (https)"
            value={form.heroImage}
            onChange={(event) => setForm({ ...form, heroImage: event.target.value })}
          />
          <select
            className="p-3 text-sm"
            value={form.tryOnType}
            onChange={(event) => setForm({ ...form, tryOnType: event.target.value })}
          >
            {['none', 'earrings', 'necklace', 'ring', 'bracelet'].map((value) => (
              <option key={value} value={value}>{value}</option>
            ))}
          </select>
        </div>
        <textarea
          className="mt-3 w-full p-3 text-sm"
          rows="2"
          placeholder="Description"
          value={form.description}
          onChange={(event) => setForm({ ...form, description: event.target.value })}
        />
        <div className="mt-3 flex flex-wrap items-center gap-6">
          {editing && (
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={form.isActive} onChange={(event) => setForm({ ...form, isActive: event.target.checked })} /> Active on storefront
            </label>
          )}
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={form.showInHero} onChange={(event) => setForm({ ...form, showInHero: event.target.checked })} /> Show in homepage hero
          </label>
          <label className="flex items-center gap-2 text-sm">
            Hero order{' '}
            <input
              type="number"
              min="0"
              className="w-20 px-2 py-1 text-sm"
              value={form.heroOrder}
              onChange={(event) => setForm({ ...form, heroOrder: Number(event.target.value) })}
            />
          </label>
        </div>
        <div className="mt-4 flex gap-3">
          <button type="submit" className="btn-primary">{editing ? 'Save changes' : 'Create category'}</button>
          {editing && (
            <button type="button" className="btn-secondary" onClick={() => { setEditing(''); setForm(empty); }}>
              Cancel
            </button>
          )}
        </div>
      </form>
      {error && (
        <div role="alert" className="catalogue-alert-error mb-4 text-sm">
          {error} <button type="button" onClick={load} className="underline">Retry</button>
        </div>
      )}
      {loading && <p className="text-sm ink-muted">Loading categories…</p>}
      <div className="space-y-3">
        {items.map((category) => (
          <div key={category._id} className="paper-box flex flex-wrap items-center justify-between gap-3 p-4">
            <div>
              <strong>{category.name}</strong>
              {category.showInHero && (
                <span className="ml-2 ink-brass inline-flex items-center gap-1 text-xs font-medium">
                  <Star size={12} strokeWidth={1.5} fill="currentColor" aria-hidden="true" />
                  <span>Hero</span>
                </span>
              )}
              <p className="text-sm ink-muted">
                /{category.slug} · {category.tryOnType || 'none'} · {category.isActive ? 'Active' : 'Archived'}
              </p>
            </div>
            <div className="flex gap-2">
              <button type="button" className="btn-secondary" onClick={() => edit(category)}>Edit</button>
              <button type="button" className="btn-secondary" onClick={() => setArchiveTarget(category)}>
                {category.isActive ? 'Archive' : 'Delete'}
              </button>
            </div>
          </div>
        ))}
      </div>

      <ConfirmDialog
        open={Boolean(archiveTarget)}
        title={`${archiveTarget?.isActive ? 'Archive' : 'Delete'} "${archiveTarget?.name || ''}"?`}
        message="This updates category visibility in the storefront catalogue."
        confirmLabel={archiveTarget?.isActive ? 'Archive' : 'Delete'}
        danger={!archiveTarget?.isActive}
        onCancel={() => setArchiveTarget(null)}
        onConfirm={confirmArchive}
      />
    </div>
  );
}
