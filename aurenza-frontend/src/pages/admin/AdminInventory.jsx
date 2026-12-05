import { useCallback, useEffect, useState } from 'react';
import api from '../../api/axios';
import toast from 'react-hot-toast';

export default function AdminInventory() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [values, setValues] = useState({});

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const r = await api.get('/admin/inventory');
      setItems(r.data || []);
      setValues(Object.fromEntries((r.data || []).map((p) => [p._id, p.stock])));
    } catch (e) {
      setError(e.userMessage || 'Could not load inventory.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const updateStock = async (p) => {
    const stock = Number(values[p._id]);
    if (!Number.isInteger(stock) || stock < 0) {
      toast.error('Stock must be a non-negative whole number.');
      return;
    }
    if (p.variants?.length) {
      toast.error('This product uses variant-level stock. Edit its variants in Product Management.');
      return;
    }
    if (!confirm(`Save stock quantity ${stock} for ${p.name}?`)) return;
    try {
      await api.put(`/admin/inventory/${p._id}`, { stock, reason: 'Admin inventory page adjustment' });
      toast.success('Stock updated and movement recorded.');
      load();
    } catch (e) {
      toast.error(e.userMessage || 'Could not update stock.');
    }
  };

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-3xl font-display">Inventory</h1>
          <p className="mt-1 text-sm ink-muted">Adjust stock with an auditable movement record.</p>
        </div>
        <button type="button" className="btn-outline" onClick={load}>Refresh</button>
      </div>

      {error && (
        <div role="alert" className="catalogue-alert-error mb-4 text-sm">
          {error} <button type="button" onClick={load} className="ml-2 underline">Retry</button>
        </div>
      )}
      {loading && <p className="mb-4 text-sm ink-muted">Loading inventory…</p>}

      <div className="space-y-3">
        {items.map((p) => (
          <div key={p._id} className="paper-box flex flex-wrap items-center justify-between gap-3 p-4">
            <div className="min-w-[200px] flex-1">
              <p className="font-display text-lg">{p.name}</p>
              <p className="text-sm ink-muted">
                {p.category?.name} · SKU: {p.sku || '—'}
                {p.variants?.length ? ` · ${p.variants.length} variants` : ''}
              </p>
              <p className={`text-xs ${p.stock <= 5 ? 'ink-oxblood font-medium' : 'ink-muted'}`}>
                {p.stock <= 0 ? 'Out of stock' : p.stock <= 5 ? 'Low stock' : 'In stock'} · {p.stock} units
              </p>
            </div>
            <input
              aria-label={`Stock for ${p.name}`}
              type="number"
              min="0"
              step="1"
              value={values[p._id] ?? p.stock}
              disabled={!!p.variants?.length}
              onChange={(e) => setValues({ ...values, [p._id]: e.target.value })}
              className="w-24 px-3 py-2 text-center text-sm"
            />
            <button
              type="button"
              className="btn-outline"
              disabled={!!p.variants?.length}
              onClick={() => updateStock(p)}
            >
              Save stock
            </button>
          </div>
        ))}
        {!loading && !error && !items.length && (
          <div className="paper-box p-8 text-center text-sm ink-muted">
            No products in inventory.
          </div>
        )}
      </div>
    </div>
  );
}
